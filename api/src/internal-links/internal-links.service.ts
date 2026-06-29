import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { PrismaService } from '../database/prisma.service';
import { SemanticService } from '../semantic/semantic.service';
import { StrapiService } from '../integrations/strapi.service';

@Injectable()
export class InternalLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly semantic: SemanticService,
    private readonly strapi: StrapiService,
  ) {}

  list(workspaceId: string, status?: string) {
    return this.prisma.internalLinkSuggestion.findMany({
      where: { workspaceId, ...(status ? { status } : {}) },
      include: {
        sourceContentItem: { select: { id: true, title: true, slug: true } },
        targetContentItem: { select: { id: true, title: true, slug: true } },
      },
      orderBy: [{ confidence: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
  }

  async scan(workspaceId: string, siteId: string, limit = 50) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');

    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const items = await this.prisma.contentItem.findMany({
      where: { siteId, status: { not: 'ARCHIVED' } },
      orderBy: { updatedAt: 'desc' },
      take: Math.max(2, Math.min(500, safeLimit * 4)),
    });

    let created = 0;
    for (const source of items) {
      if (!source.bodyText || source.bodyText.length < 120) continue;
      const matches = await this.semantic.search(workspaceId, {
        query: `${source.title}\n${source.summary ?? ''}`,
        limit: 6,
        siteId,
        sourceTypes: ['content'],
      });

      for (const match of matches.results) {
        const target = items.find((item: any) => item.id === match.contentItemId);
        if (!target || target.id === source.id) continue;

        const targetUrl = `${site.url.replace(/\/$/, '')}/${target.slug.replace(/^\//, '')}`;
        if (source.bodyText.includes(targetUrl)) continue;

        const anchor = this.anchor(source.bodyText, target.title);
        if (!anchor) continue;
        const insertion = this.insertionPoint(source.bodyText, anchor);

        try {
          await this.prisma.internalLinkSuggestion.create({
            data: {
              workspaceId,
              siteId,
              sourceContentItemId: source.id,
              targetContentItemId: target.id,
              anchor,
              insertionAfterText: insertion,
              proposedHtml: `<a href="${targetUrl}">${this.escape(anchor)}</a>`,
              confidence: Math.max(50, Math.min(98, Math.round(Number(match.similarity) * 100))),
              evidence: { semanticSimilarity: match.similarity, targetUrl },
            },
          });
          created++;
          if (created >= safeLimit) return { created, limitReached: true };
        } catch {
          // Duplicate suggestions are skipped by the compound unique constraint.
        }
      }
    }

    return { created, limitReached: false };
  }

  async apply(workspaceId: string, suggestionId: string, publish = false) {
    const suggestion = await this.prisma.internalLinkSuggestion.findFirst({
      where: { id: suggestionId, workspaceId },
      include: {
        sourceContentItem: { include: { site: true } },
        targetContentItem: true,
      },
    });
    if (!suggestion) throw new NotFoundException('Suggestion not found');
    if (suggestion.status === 'APPLIED') return suggestion;

    const source = suggestion.sourceContentItem;
    const target = suggestion.targetContentItem;
    const url = `${source.site.url.replace(/\/$/, '')}/${target.slug.replace(/^\//, '')}`;
    const updated = this.insert(
      source.bodyText ?? '',
      suggestion.anchor,
      url,
      suggestion.insertionAfterText ?? undefined,
    );
    if (updated === (source.bodyText ?? '')) {
      throw new BadRequestException('A safe insertion point could not be found; review the suggestion manually');
    }

    await this.strapi.updateEntry(source.siteId, source.id, { body: updated });
    if (publish) {
      await this.strapi.publishContentItem(source.siteId, source.id, { body: updated });
    }
    await this.prisma.contentItem.update({
      where: { id: source.id },
      data: { bodyText: updated, status: publish ? 'PUBLISHED' : 'REVIEW' },
    });

    return this.prisma.internalLinkSuggestion.update({
      where: { id: suggestion.id },
      data: {
        status: 'APPLIED',
        appliedAt: new Date(),
        evidence: {
          ...((suggestion.evidence as any) ?? {}),
          appliedUrl: url,
          published: publish,
        },
      },
    });
  }

  async reject(workspaceId: string, id: string) {
    const row = await this.prisma.internalLinkSuggestion.findFirst({ where: { id, workspaceId } });
    if (!row) throw new NotFoundException('Suggestion not found');
    return this.prisma.internalLinkSuggestion.update({
      where: { id },
      data: { status: 'REJECTED' },
    });
  }

  private anchor(body: string, title: string) {
    const words = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 3);
    const candidates = [title, ...words.slice(0, 5)];
    for (const candidate of candidates) {
      const match = body.match(new RegExp(`\\b${this.regexp(candidate)}\\b`, 'i'));
      if (match) return match[0];
    }
    return null;
  }

  private insertionPoint(body: string, anchor: string) {
    const paragraphs = body.split(/\n\s*\n/);
    return paragraphs
      .find((paragraph) => paragraph.toLowerCase().includes(anchor.toLowerCase()))
      ?.slice(0, 240);
  }

  private insert(body: string, anchor: string, url: string, hint?: string) {
    if (/<\/?[a-z][\s\S]*>/i.test(body)) {
      const $ = cheerio.load(body, { xmlMode: false }, false);
      let changed = false;
      $('p,li').each((_, element) => {
        if (changed || $(element).find('a').length) return;
        if (hint && !$(element).text().includes(hint.slice(0, 40))) return;
        const html = $(element).html() ?? '';
        const expression = new RegExp(`\\b${this.regexp(anchor)}\\b`, 'i');
        if (!expression.test($(element).text())) return;
        $(element).html(html.replace(expression, `<a href="${url}">$&</a>`));
        changed = true;
      });
      return changed ? $.html() : body;
    }

    const expression = new RegExp(`\\b${this.regexp(anchor)}\\b`, 'i');
    return body.replace(expression, `[${anchor}](${url})`);
  }

  private regexp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private escape(value: string) {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character] ?? character));
  }
}
