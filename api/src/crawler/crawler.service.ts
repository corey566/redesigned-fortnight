import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import { createHash } from 'crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CrawlerService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  async crawl(input: { workspaceId: string; targetUrl: string; siteId?: string; competitorId?: string; maxPages?: number }) {
    const target = new URL(input.targetUrl.startsWith('http') ? input.targetUrl : `https://${input.targetUrl}`);
    if (!['http:', 'https:'].includes(target.protocol)) throw new BadRequestException('Only HTTP and HTTPS targets are supported');
    await this.authorizeTarget(input, target);
    const maxPages = Math.min(Math.max(1, input.maxPages ?? this.config.get<number>('CRAWLER_MAX_PAGES', 100)), 1000);
    const run = await this.prisma.crawlRun.create({
      data: { workspaceId: input.workspaceId, targetUrl: target.toString(), siteId: input.siteId, competitorId: input.competitorId, maxPages, status: 'RUNNING', startedAt: new Date() },
    });
    try {
      const robotsUrl = new URL('/robots.txt', target).toString();
      const robotsResponse = await this.fetchLimited(robotsUrl, 'text/plain', 512 * 1024).catch(() => null);
      const robotsText = robotsResponse?.ok && new URL(robotsResponse.url).origin === target.origin ? robotsResponse.body : '';
      const robots = robotsParser(robotsUrl, robotsText);
      const queue = [target.toString()];
      const seen = new Set<string>();
      let count = 0;
      while (queue.length && count < maxPages) {
        const url = queue.shift()!;
        if (seen.has(url)) continue;
        seen.add(url);
        if (!robots.isAllowed(url, this.config.get<string>('CRAWLER_USER_AGENT'))) continue;
        const started = Date.now();
        const fetched = await this.fetchLimited(url, 'text/html').catch(() => null);
        if (!fetched || new URL(fetched.url).origin !== target.origin) continue;
        const finalUrl = fetched.url;
        seen.add(finalUrl);
        const page = this.parse(finalUrl, target.origin, fetched.body, fetched.status, Date.now() - started);
        await this.prisma.crawlPage.upsert({
          where: { crawlRunId_url: { crawlRunId: run.id, url: finalUrl } },
          update: page,
          create: { crawlRunId: run.id, url: finalUrl, ...page },
        });
        for (const link of page.internalLinks as string[]) {
          if (!seen.has(link) && queue.length + seen.size < maxPages * 4) queue.push(link);
        }
        count++;
        await new Promise((resolve) => setTimeout(resolve, this.config.get<number>('CRAWLER_DELAY_MS', 800)));
      }
      const metrics = await this.metrics(run.id);
      return this.prisma.crawlRun.update({
        where: { id: run.id },
        data: { status: 'SUCCEEDED', pagesCrawled: count, metrics, finishedAt: new Date() },
        include: { pages: true },
      });
    } catch (error) {
      await this.prisma.crawlRun.update({
        where: { id: run.id },
        data: { status: 'FAILED', error: error instanceof Error ? error.message.slice(0, 4000) : String(error).slice(0, 4000), finishedAt: new Date() },
      });
      throw error;
    }
  }

  private async authorizeTarget(input: { workspaceId: string; siteId?: string; competitorId?: string }, target: URL) {
    if (input.siteId && input.competitorId) throw new BadRequestException('Choose either a site or a competitor target');
    if (input.siteId) {
      const site = await this.prisma.site.findFirst({ where: { id: input.siteId, workspaceId: input.workspaceId } });
      if (!site) throw new NotFoundException('Site not found');
      if (target.hostname !== site.hostname && !target.hostname.endsWith(`.${site.hostname}`)) throw new BadRequestException('Target hostname does not match the selected site');
      return;
    }
    if (input.competitorId) {
      const competitor = await this.prisma.competitor.findFirst({ where: { id: input.competitorId, workspaceId: input.workspaceId } });
      if (!competitor) throw new NotFoundException('Competitor not found');
      const domain = competitor.domain.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
      if (target.hostname !== domain && !target.hostname.endsWith(`.${domain}`)) throw new BadRequestException('Target hostname does not match the selected competitor');
      return;
    }
    const [site, competitor] = await Promise.all([
      this.prisma.site.findFirst({ where: { workspaceId: input.workspaceId, hostname: target.hostname } }),
      this.prisma.competitor.findFirst({ where: { workspaceId: input.workspaceId, domain: { contains: target.hostname, mode: 'insensitive' } } }),
    ]);
    if (!site && !competitor) throw new BadRequestException('Register the site or competitor before crawling it');
  }

  private async fetchLimited(url: string, accept: string, maxBytes?: number) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.get<number>('CRAWLER_TIMEOUT_MS', 20000));
    try {
      let current = url;
      for (let redirects = 0; redirects <= 5; redirects += 1) {
        await this.assertSafeNetworkTarget(current);
        const response = await fetch(current, {
          headers: { 'user-agent': this.config.get<string>('CRAWLER_USER_AGENT', 'SearchWeaveBot/0.4'), accept },
          redirect: 'manual',
          signal: controller.signal,
        });
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location');
          if (!location) throw new BadRequestException('Redirect response is missing a Location header');
          current = new URL(location, current).toString();
          continue;
        }
        const contentType = response.headers.get('content-type') ?? '';
        const allowed = accept === 'text/html' ? contentType.includes('text/html') : true;
        if (!allowed) return { ok: response.ok, status: response.status, url: response.url || current, body: '' };
        const limit = maxBytes ?? this.config.get<number>('CRAWLER_MAX_BYTES', 5 * 1024 * 1024);
        const declared = Number(response.headers.get('content-length') ?? 0);
        if (declared > limit) throw new BadRequestException(`Response exceeds ${limit} bytes`);
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > limit) throw new BadRequestException(`Response exceeds ${limit} bytes`);
        return { ok: response.ok, status: response.status, url: response.url || current, body: buffer.toString('utf8') };
      }
      throw new BadRequestException('Too many redirects');
    } finally {
      clearTimeout(timeout);
    }
  }

  private async assertSafeNetworkTarget(url: string) {
    if (this.config.get<string>('CRAWLER_ALLOW_PRIVATE_NETWORKS', 'false') === 'true') return;
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
      throw new BadRequestException('Private network crawl targets are disabled');
    }
    const records = await lookup(hostname, { all: true, verbatim: true });
    if (!records.length || records.some((record) => this.isPrivateAddress(record.address))) {
      throw new BadRequestException('Private or reserved network crawl targets are disabled');
    }
  }

  private isPrivateAddress(address: string) {
    if (isIP(address) === 4) {
      const parts = address.split('.').map(Number);
      const [a, b] = parts;
      return a === 0 || a === 10 || a === 127 || a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 192 && b === 0) ||
        (a === 198 && (b === 18 || b === 19));
    }
    if (isIP(address) === 6) {
      const value = address.toLowerCase();
      return value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') ||
        /^fe[89ab]/.test(value) || value.startsWith('::ffff:127.') || value.startsWith('::ffff:10.') ||
        value.startsWith('::ffff:192.168.') || /^::ffff:172\.(1[6-9]|2\d|3[01])\./.test(value);
    }
    return true;
  }

  private parse(url: string, origin: string, html: string, statusCode: number, responseMs: number) {
    const $ = cheerio.load(html);
    const structuredData = $('script[type="application/ld+json"]').map((_i, el) => {
      try { return JSON.parse($(el).text()); } catch { return null; }
    }).get().filter(Boolean);
    $('script,style,noscript,svg').remove();
    const links = $('a[href]').map((_i, el) => $(el).attr('href')).get().map((href) => {
      try {
        const parsed = new URL(href!, url);
        if (!['http:', 'https:'].includes(parsed.protocol)) return '';
        parsed.hash = '';
        return parsed.toString();
      } catch { return ''; }
    }).filter(Boolean);
    const unique = [...new Set(links)];
    const text = $('body').text().replace(/\s+/g, ' ').trim();
    return {
      statusCode,
      title: $('title').first().text().trim() || null,
      metaDescription: $('meta[name="description"]').attr('content')?.trim() || null,
      canonical: $('link[rel="canonical"]').attr('href') || null,
      h1: $('h1').first().text().trim() || null,
      headings: $('h1,h2,h3,h4,h5,h6').map((_i, el) => ({ level: el.tagName, text: $(el).text().trim() })).get(),
      wordCount: text ? text.split(/\s+/).length : 0,
      internalLinks: unique.filter((link) => new URL(link).origin === origin),
      externalLinks: unique.filter((link) => new URL(link).origin !== origin),
      images: $('img').map((_i, el) => ({ src: $(el).attr('src'), alt: $(el).attr('alt') ?? '', width: $(el).attr('width'), height: $(el).attr('height') })).get(),
      structuredData,
      contentHash: createHash('sha256').update(text).digest('hex'),
      responseMs,
    };
  }

  private async metrics(crawlRunId: string) {
    const pages = await this.prisma.crawlPage.findMany({ where: { crawlRunId } });
    return {
      pages: pages.length,
      broken: pages.filter((page: any) => page.statusCode >= 400).length,
      missingTitles: pages.filter((page: any) => !page.title).length,
      missingDescriptions: pages.filter((page: any) => !page.metaDescription).length,
      missingH1: pages.filter((page: any) => !page.h1).length,
      averageWords: pages.length ? Math.round(pages.reduce((sum: number, page: any) => sum + page.wordCount, 0) / pages.length) : 0,
    };
  }
}
