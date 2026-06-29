import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class OpportunitiesService {
  constructor(private readonly prisma: PrismaService) {}
  list(workspaceId: string) { return this.prisma.opportunity.findMany({ where: { workspaceId }, orderBy: [{ priority: 'desc' }, { score: 'desc' }] }); }
  async analyze(workspaceId: string) {
    const main = await this.prisma.site.findFirst({ where: { workspaceId, isPrimary: true } });
    if (!main) return { created: 0, reason: 'No primary site configured' };
    const mainRun = await this.prisma.crawlRun.findFirst({ where: { siteId: main.id, status: 'SUCCEEDED' }, orderBy: { finishedAt: 'desc' }, include: { pages: true } });
    const competitorRuns = await this.prisma.crawlRun.findMany({ where: { workspaceId, competitorId: { not: null }, status: 'SUCCEEDED' }, orderBy: { finishedAt: 'desc' }, include: { pages: true, competitor: true }, distinct: ['competitorId'] });
    if (!mainRun) return { created: 0, reason: 'Main site has not been crawled' };
    const mainTokens = new Set(mainRun.pages.flatMap((p:any) => this.tokens(p.title ?? ''))); let created = 0;
    for (const page of mainRun.pages) {
      const issues = [!page.title && 'missing title', !page.metaDescription && 'missing meta description', !page.h1 && 'missing H1', page.statusCode >= 400 && `HTTP ${page.statusCode}`].filter(Boolean);
      if (issues.length) { await this.createUnique({ workspaceId, siteId: main.id, type: 'TECHNICAL_SEO', title: `Fix ${new URL(page.url).pathname}`, reason: issues.join(', '), score: Math.min(100, 55 + issues.length * 10), evidence: { url: page.url, issues } }); created++; }
    }
    for (const run of competitorRuns) for (const page of run.pages) {
      const title = page.title?.trim(); if (!title) continue;
      const tokens = this.tokens(title); const missing = tokens.filter(t => !mainTokens.has(t));
      if (missing.length >= 3 && page.wordCount >= 300) { await this.createUnique({ workspaceId, siteId: main.id, competitorId: run.competitorId ?? undefined, type: 'CONTENT_GAP', title: `Content gap: ${title}`, reason: `Competitor covers a substantial topic not strongly represented on the main site.`, score: Math.min(95, 45 + missing.length * 4 + Math.min(20, Math.floor(page.wordCount / 250))), evidence: { competitor: run.competitor?.domain, sourceUrl: page.url, missingTerms: missing.slice(0, 12), wordCount: page.wordCount } }); created++; }
    }
    return { created };
  }
  private async createUnique(input: any) {
    const existing = await this.prisma.opportunity.findFirst({ where: { workspaceId: input.workspaceId, title: input.title, status: { in: ['NEW','REVIEWED','APPROVED','IN_PROGRESS'] } } });
    if (!existing) await this.prisma.opportunity.create({ data: { ...input, priority: input.score >= 85 ? 'CRITICAL' : input.score >= 70 ? 'HIGH' : input.score >= 45 ? 'MEDIUM' : 'LOW', actionPlan: {} } });
  }
  private tokens(text: string) { const stop = new Set(['the','and','for','with','from','this','that','your','you','how','what','are','best','guide','2026']); return [...new Set(text.toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(t=>t.length>3&&!stop.has(t)))]; }
}
