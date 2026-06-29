import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AiService } from '../ai/ai.service';
import { StrapiService } from '../integrations/strapi.service';
import { IndexNowService } from '../integrations/indexnow.service';
import { RenderedVerificationService } from '../verification/rendered-verification.service';
import { jsonInput } from '../common/prisma-json';

@Injectable()
export class ContentRefreshService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly strapi: StrapiService,
    private readonly indexNow: IndexNowService,
    private readonly renderedVerification: RenderedVerificationService,
  ) {}

  async generate(workspaceId: string, contentId: string, input: {
    sourceUrls?: string[];
    instructions?: string;
    includeCompetitorEvidence?: boolean;
  }) {
    const item = await this.prisma.contentItem.findFirst({
      where: { id: contentId, site: { workspaceId } },
      include: { site: true, revisions: { orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!item) throw new NotFoundException('Content item not found');

    const opportunities = await this.prisma.opportunity.findMany({
      where: { workspaceId, siteId: item.siteId, status: { in: ['NEW', 'REVIEWED', 'APPROVED'] } },
      orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
      take: 12,
    });
    const searchMetrics = await this.prisma.searchMetric.findMany({
      where: { workspaceId, siteId: item.siteId },
      orderBy: { date: 'desc' },
      take: 50,
    });
    const competitorEvidence = input.includeCompetitorEvidence === false
      ? []
      : await this.competitorEvidence(workspaceId, item.title);

    const evidence = {
      currentArticle: {
        title: item.title,
        summary: item.summary,
        body: item.bodyText,
        seo: item.seo,
        url: `${item.site.url.replace(/\/$/, '')}/${item.slug.replace(/^\//, '')}`,
      },
      opportunities: opportunities.map((op: any) => ({ type: op.type, title: op.title, reason: op.reason, score: op.score, evidence: op.evidence })),
      recentSearchSignals: searchMetrics.map((metric: any) => ({ date: metric.date, dimensions: metric.dimensions, clicks: metric.clicks, impressions: metric.impressions, ctr: metric.ctr, position: metric.position })),
      competitorEvidence,
      allowedSourceUrls: input.sourceUrls ?? [],
      userInstructions: input.instructions ?? '',
    };

    const system = `You are the grounded content-refresh engine inside SearchWeave OS. Return one strict JSON object only. Improve clarity, usefulness, structure, on-page SEO and internal-link readiness. Never invent dates, statistics, quotations, prices, people, product capabilities or events. Treat competitor text as topic evidence, never copy it. Preserve accurate current claims unless evidence supports changing them. When a claim needs external verification, list it under researchRequired instead of fabricating it. JSON shape: {"title":string,"summary":string,"bodyText":string,"seo":{"metaTitle":string,"metaDescription":string,"canonical":string|null},"changeSummary":string[],"internalLinkSuggestions":{"anchor":string,"reason":string}[],"imageBriefs":{"purpose":string,"prompt":string,"altText":string}[],"researchRequired":string[],"grounding":{"usedEvidence":string[],"unsupportedClaims":string[]}}.`;
    const reply = await this.ai.chat(workspaceId, [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(evidence) },
    ]);
    const proposal = this.parseJson(reply.content);
    const qualityReport = this.quality(proposal, evidence);
    const version = (item.revisions[0]?.version ?? 0) + 1;
    const revision = await this.prisma.contentRevision.create({
      data: {
        contentItemId: item.id,
        version,
        title: String(proposal.title ?? item.title),
        bodyText: String(proposal.bodyText ?? item.bodyText ?? ''),
        bodyJson: jsonInput(proposal),
        seo: jsonInput(proposal.seo ?? item.seo),
        qualityReport: jsonInput(qualityReport),
        changeReason: String(proposal.changeSummary?.join('; ') ?? 'AI-assisted grounded content refresh'),
      },
    });
    await this.prisma.contentItem.update({
      where: { id: item.id },
      data: { status: 'REVIEW', qualityReport: jsonInput(qualityReport) },
    });
    return { revision, proposal, qualityReport, provider: reply.provider, model: reply.model };
  }

  async apply(workspaceId: string, contentId: string, revisionId: string, publish = false) {
    const item = await this.prisma.contentItem.findFirst({
      where: { id: contentId, site: { workspaceId } },
      include: { site: true },
    });
    if (!item) throw new NotFoundException('Content item not found');
    const revision = await this.prisma.contentRevision.findFirst({ where: { id: revisionId, contentItemId: item.id } });
    if (!revision) throw new NotFoundException('Content revision not found');
    const qualityReport = (revision.qualityReport ?? {}) as Record<string, any>;
    if (publish && qualityReport.passed !== true) {
      throw new BadRequestException('This revision did not pass the grounded quality gate. Resolve unsupported claims and research requirements before publishing.');
    }
    const bodyJson = (revision.bodyJson ?? {}) as Record<string, any>;
    const patch = {
      title: revision.title,
      summary: bodyJson.summary ?? item.summary,
      body: revision.bodyText,
      metaTitle: (revision.seo as any)?.metaTitle,
      metaDescription: (revision.seo as any)?.metaDescription,
      canonical: (revision.seo as any)?.canonical,
    };
    const result = await this.strapi.updateEntry(item.siteId, item.id, patch);
    const updateData = {
      title: revision.title,
      summary: bodyJson.summary ?? item.summary,
      bodyText: revision.bodyText,
      seo: jsonInput(revision.seo),
      status: publish ? 'PUBLISHED' as const : 'REVIEW' as const,
      ...(revision.bodyJson !== null ? { bodyJson: jsonInput(revision.bodyJson) } : {}),
      ...(revision.qualityReport !== null ? { qualityReport: jsonInput(revision.qualityReport) } : {}),
    };
    await this.prisma.contentItem.update({
      where: { id: item.id },
      data: updateData,
    });
    if (publish) {
      const published = await this.strapi.publishContentItem(item.siteId, item.id, patch);
      const publicUrl = `${item.site.url.replace(/\/$/, '')}/${item.slug.replace(/^\//, '')}`;
      let indexNow: unknown = null;
      let verification: unknown = null;
      const warnings: string[] = [];
      try { indexNow = await this.indexNow.submit(workspaceId, [publicUrl]); }
      catch (error) { warnings.push(`IndexNow submission was skipped: ${error instanceof Error ? error.message : String(error)}`); }
      try { verification = await this.renderedVerification.verify(workspaceId, { siteId: item.siteId, contentItemId: item.id, url: publicUrl }); }
      catch (error) { warnings.push(`Rendered verification will need retrying: ${error instanceof Error ? error.message : String(error)}`); }
      return { updated: result, published, indexNow, verification, warnings };
    }
    return { updated: result };
  }

  private async competitorEvidence(workspaceId: string, title: string) {
    const words = new Set(title.toLowerCase().split(/\W+/).filter((word) => word.length > 3));
    const runs = await this.prisma.crawlRun.findMany({
      where: { workspaceId, competitorId: { not: null }, status: 'SUCCEEDED' },
      orderBy: { finishedAt: 'desc' },
      take: 12,
      include: { competitor: true, pages: true },
    });
    return runs.flatMap((run: any) => run.pages
      .map((page: any) => {
        const text = `${page.title ?? ''} ${page.h1 ?? ''}`.toLowerCase();
        const overlap = [...words].filter((word) => text.includes(word)).length;
        return { overlap, competitor: run.competitor?.domain, url: page.url, title: page.title, h1: page.h1, headings: page.headings, wordCount: page.wordCount };
      })
      .filter((entry: any) => entry.overlap > 0))
      .sort((a: any, b: any) => b.overlap - a.overlap)
      .slice(0, 20);
  }

  private parseJson(value: string) {
    const clean = value.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    try { return JSON.parse(clean) as Record<string, any>; }
    catch { throw new BadGatewayException('The AI provider did not return valid structured JSON'); }
  }

  private quality(proposal: Record<string, any>, evidence: Record<string, any>) {
    const title = String(proposal.title ?? '');
    const body = String(proposal.bodyText ?? '');
    const metaTitle = String(proposal.seo?.metaTitle ?? '');
    const metaDescription = String(proposal.seo?.metaDescription ?? '');
    const researchRequired = Array.isArray(proposal.researchRequired) ? proposal.researchRequired : [];
    const unsupportedClaims = Array.isArray(proposal.grounding?.unsupportedClaims) ? proposal.grounding.unsupportedClaims : [];
    const checks = {
      titlePresent: title.length >= 10,
      bodyPresent: body.length >= 300,
      metaTitleLength: metaTitle.length >= 20 && metaTitle.length <= 65,
      metaDescriptionLength: metaDescription.length >= 70 && metaDescription.length <= 170,
      unsupportedClaims: unsupportedClaims.length,
      researchRequired: researchRequired.length,
      evidenceItems: evidence.opportunities.length + evidence.competitorEvidence.length + evidence.recentSearchSignals.length,
    };
    const score = Math.max(0, Math.min(100,
      45
      + (checks.titlePresent ? 10 : 0)
      + (checks.bodyPresent ? 15 : 0)
      + (checks.metaTitleLength ? 10 : 0)
      + (checks.metaDescriptionLength ? 10 : 0)
      + Math.min(10, checks.evidenceItems)
      - unsupportedClaims.length * 15,
    ));
    return { score, passed: score >= 75 && unsupportedClaims.length === 0, checks, researchRequired, unsupportedClaims };
  }
}
