import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class RenderedVerificationService {
  constructor(private readonly prisma: PrismaService) {}

  list(workspaceId: string, siteId?: string) {
    return this.prisma.renderedPageCheck.findMany({ where: { workspaceId, ...(siteId ? { siteId } : {}) }, orderBy: { checkedAt: 'desc' }, take: 100 });
  }

  async verify(workspaceId: string, input: { siteId: string; contentItemId?: string; url?: string }) {
    const site = await this.prisma.site.findFirst({ where: { id: input.siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    const item = input.contentItemId
      ? await this.prisma.contentItem.findFirst({ where: { id: input.contentItemId, siteId: site.id } })
      : null;
    if (input.contentItemId && !item) throw new NotFoundException('Content item not found');

    const proposed = input.url ?? (item ? `${site.url.replace(/\/$/, '')}/${item.slug.replace(/^\//, '')}` : site.url);
    const url = new URL(proposed, site.url);
    const siteOrigin = new URL(site.url).origin;
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== siteOrigin) {
      throw new BadRequestException('Rendered verification is restricted to the selected site origin');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let response: Response;
    try {
      response = await fetch(url, { redirect: 'follow', signal: controller.signal, headers: { 'user-agent': 'SearchWeaveVerifier/0.4', accept: 'text/html' } });
    } catch (error) {
      throw new BadGatewayException(`Rendered page could not be fetched: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      clearTimeout(timeout);
    }
    if (new URL(response.url).origin !== siteOrigin) throw new BadRequestException('Rendered page redirected outside the selected site');
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (declared > 5 * 1024 * 1024) throw new BadRequestException('Rendered page exceeds the 5 MB verification limit');
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 5 * 1024 * 1024) throw new BadRequestException('Rendered page exceeds the 5 MB verification limit');
    const html = buffer.toString('utf8');
    const $ = cheerio.load(html);
    const title = $('title').first().text().trim() || null;
    const metaDescription = $('meta[name="description"]').attr('content')?.trim() || null;
    const h1 = $('h1').first().text().trim() || null;
    const canonical = $('link[rel="canonical"]').attr('href') || null;
    const schemaCount = $('script[type="application/ld+json"]').length;
    const imageCount = $('img').length;
    let internalLinkCount = 0;
    $('a[href]').each((_, element) => {
      try { if (new URL($(element).attr('href')!, response.url).origin === siteOrigin) internalLinkCount++; } catch { /* ignore malformed links */ }
    });

    const expected = {
      title: item?.title ?? null,
      metaDescription: (item?.seo as any)?.metaDescription ?? null,
      canonical: (item?.seo as any)?.canonical ?? null,
      h1: item?.title ?? null,
    };
    const actual = { title, metaDescription, h1, canonical, schemaCount, imageCount, internalLinkCount, finalUrl: response.url };
    const issues: string[] = [];
    if (!response.ok) issues.push(`HTTP status ${response.status}`);
    if (!title) issues.push('Missing document title');
    if (!metaDescription) issues.push('Missing meta description');
    if (!h1) issues.push('Missing H1');
    if (!canonical) issues.push('Missing canonical link');
    if (schemaCount === 0) issues.push('No JSON-LD structured data');
    if (item && title && expected.title && this.normalize(title) !== this.normalize(String(expected.title))) issues.push('Rendered title differs from the content record');
    if (item && expected.metaDescription && metaDescription !== expected.metaDescription) issues.push('Rendered meta description differs from the content record');
    const score = Math.max(0, 100 - issues.length * 12 - (response.ok ? 0 : 20));
    return this.prisma.renderedPageCheck.create({
      data: { workspaceId, siteId: site.id, contentItemId: item?.id, url: url.toString(), statusCode: response.status, title, metaDescription, h1, canonical, schemaCount, imageCount, internalLinkCount, score, expected, actual, issues },
    });
  }

  private normalize(value: string) { return value.toLowerCase().replace(/\s+/g, ' ').trim(); }
}
