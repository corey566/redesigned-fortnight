import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AUTOMATION_QUEUE } from './jobs.service';
import { PrismaService } from '../database/prisma.service';
import { CrawlerService } from '../crawler/crawler.service';
import { StrapiService } from '../integrations/strapi.service';
import { OpportunitiesService } from '../opportunities/opportunities.service';
import { SearchConsoleService } from '../integrations/search-console.service';
import { GoogleAnalyticsService } from '../integrations/google-analytics.service';
import { BingWebmasterService } from '../integrations/bing-webmaster.service';
import { IndexNowService } from '../integrations/indexnow.service';
import { ContentRefreshService } from '../content/content-refresh.service';
import { SemanticService } from '../semantic/semantic.service';
import { MediaService } from '../media/media.service';
import { RenderedVerificationService } from '../verification/rendered-verification.service';
import { InternalLinksService } from '../internal-links/internal-links.service';
import { ExperimentsService } from '../experiments/experiments.service';

@Processor(AUTOMATION_QUEUE)
export class JobsProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crawler: CrawlerService,
    private readonly strapi: StrapiService,
    private readonly opportunities: OpportunitiesService,
    private readonly searchConsole: SearchConsoleService,
    private readonly analytics: GoogleAnalyticsService,
    private readonly bing: BingWebmasterService,
    private readonly indexNow: IndexNowService,
    private readonly contentRefresh: ContentRefreshService,
    private readonly semantic: SemanticService,
    private readonly media: MediaService,
    private readonly renderedVerification: RenderedVerificationService,
    private readonly internalLinks: InternalLinksService,
    private readonly experiments: ExperimentsService,
  ) { super(); }

  async process(job: Job<any>) {
    const recordId = String(job.data.recordId);
    await this.prisma.jobRecord.update({
      where: { id: recordId },
      data: { status: 'RUNNING', startedAt: new Date(), progress: 5 },
    });
    try {
      let result: unknown;
      await job.updateProgress(10);
      if (job.name === 'crawl') {
        result = await this.crawler.crawl(job.data);
      } else if (job.name === 'strapi-sync') {
        result = await this.strapi.syncSiteContent(job.data.siteId);
      } else if (job.name === 'analyze-opportunities') {
        result = await this.opportunities.analyze(job.data.workspaceId);
      } else if (job.name === 'search-console-sync') {
        result = await this.searchConsole.sync({
          workspaceId: job.data.workspaceId,
          siteId: job.data.siteId,
          startDate: job.data.startDate,
          endDate: job.data.endDate,
          dimensions: job.data.dimensions,
          rowLimit: job.data.rowLimit,
        });
      } else if (job.name === 'analytics-sync') {
        result = await this.analytics.sync({
          workspaceId: job.data.workspaceId,
          siteId: job.data.siteId,
          startDate: job.data.startDate,
          endDate: job.data.endDate,
          limit: job.data.limit,
        });
      } else if (job.name === 'bing-sync') {
        result = await this.bing.sync(job.data.workspaceId, job.data.siteId, job.data.siteUrl);
      } else if (job.name === 'indexnow-submit') {
        result = await this.indexNow.submit(job.data.workspaceId, job.data.urls);
      } else if (job.name === 'content-refresh') {
        result = await this.contentRefresh.generate(job.data.workspaceId, job.data.contentId, {
          sourceUrls: job.data.sourceUrls,
          instructions: job.data.instructions,
          includeCompetitorEvidence: job.data.includeCompetitorEvidence,
        });
      } else if (job.name === 'memory-reindex') {
        result = await this.semantic.indexWorkspace(job.data.workspaceId, { siteId: job.data.siteId });
      } else if (job.name === 'image-generate') {
        result = await this.media.generate(job.data.workspaceId, job.data);
      } else if (job.name === 'rendered-verify') {
        result = await this.renderedVerification.verify(job.data.workspaceId, job.data);
      } else if (job.name === 'internal-links-scan') {
        result = await this.internalLinks.scan(job.data.workspaceId, job.data.siteId, job.data.limit);
      } else if (job.name === 'experiment-evaluate') {
        result = await this.experiments.evaluate(job.data.workspaceId, job.data.experimentId);
      } else if (job.name === 'initial-analysis') {
        const site = await this.prisma.site.findFirst({
          where: { id: job.data.siteId, workspaceId: job.data.workspaceId },
          include: { cmsConnection: true },
        });
        if (!site) throw new Error('Primary site not found for initial analysis');
        const stages: Record<string, unknown> = {};
        if (site.cmsConnection?.status === 'CONNECTED') {
          stages.strapi = await this.strapi.syncSiteContent(site.id);
        }
        await job.updateProgress(25);
        stages.mainSiteCrawl = await this.crawler.crawl({
          workspaceId: job.data.workspaceId,
          siteId: site.id,
          targetUrl: site.url,
          maxPages: Math.min(Number(job.data.mainSiteMaxPages ?? 100), 250),
        });
        await job.updateProgress(50);
        const competitors = await this.prisma.competitor.findMany({
          where: { workspaceId: job.data.workspaceId, status: 'ACTIVE' },
          orderBy: { createdAt: 'asc' },
          take: Math.min(Number(job.data.competitorLimit ?? 10), 20),
        });
        const competitorResults: unknown[] = [];
        for (const competitor of competitors) {
          try {
            competitorResults.push(await this.crawler.crawl({
              workspaceId: job.data.workspaceId,
              competitorId: competitor.id,
              targetUrl: competitor.domain.startsWith('http') ? competitor.domain : `https://${competitor.domain}`,
              maxPages: Math.min(Number(job.data.competitorMaxPages ?? 50), 100),
            }));
          } catch (error) {
            competitorResults.push({ competitorId: competitor.id, error: error instanceof Error ? error.message : String(error) });
          }
        }
        stages.competitors = competitorResults;
        await job.updateProgress(75);
        stages.opportunities = await this.opportunities.analyze(job.data.workspaceId);
        stages.memory = await this.semantic.indexWorkspace(job.data.workspaceId);
        result = { siteId: site.id, stages, completedAt: new Date().toISOString() };
      } else {
        throw new Error(`Unsupported job: ${job.name}`);
      }
      await job.updateProgress(100);
      await this.prisma.jobRecord.update({
        where: { id: recordId },
        data: {
          status: 'SUCCEEDED',
          progress: 100,
          result: result as any,
          finishedAt: new Date(),
          error: null,
        },
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.jobRecord.update({
        where: { id: recordId },
        data: { status: 'FAILED', error: message, finishedAt: new Date() },
      });
      throw error;
    }
  }
}
