import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service';
import { JobsService } from './jobs.service';

@Injectable()
export class IntegrationSchedulerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  @Cron('0 15 2 * * *')
  async scheduleDailyDataSyncs() {
    const workspaces = await this.prisma.workspace.findMany({
      where: { automationPaused: false },
      include: { integrations: { where: { status: 'CONNECTED' } }, sites: { where: { status: 'ACTIVE' } } },
    });
    for (const workspace of workspaces as any[]) {
      const types = new Set(workspace.integrations.map((integration: any) => integration.type));
      for (const site of workspace.sites) {
        if (types.has('GOOGLE_SEARCH_CONSOLE')) {
          await this.jobs.enqueue(workspace.id, 'search-console-sync', { siteId: site.id }).catch(() => undefined);
        }
        if (types.has('GOOGLE_ANALYTICS')) {
          await this.jobs.enqueue(workspace.id, 'analytics-sync', { siteId: site.id }).catch(() => undefined);
        }
        if (types.has('BING_WEBMASTER')) {
          await this.jobs.enqueue(workspace.id, 'bing-sync', { siteId: site.id }).catch(() => undefined);
        }
      }
    }
  }

  @Cron('0 30 3 * * 1')
  async scheduleWeeklyOpportunityAnalysis() {
    const workspaces = await this.prisma.workspace.findMany({ where: { automationPaused: false } });
    for (const workspace of workspaces) {
      await this.jobs.enqueue(workspace.id, 'analyze-opportunities', {}).catch(() => undefined);
    }
  }
  @Cron('0 15 4 * * *')
  async scheduleDailySemanticIndexing() {
    const workspaces = await this.prisma.workspace.findMany({ where: { automationPaused: false }, select: { id: true } });
    for (const workspace of workspaces) {
      await this.jobs.enqueue(workspace.id, 'memory-reindex', {}).catch(() => undefined);
    }
  }

  @Cron('0 45 4 * * 0')
  async scheduleWeeklyInternalLinkScans() {
    const workspaces = await this.prisma.workspace.findMany({
      where: { automationPaused: false },
      include: { sites: { where: { status: 'ACTIVE' }, select: { id: true } } },
    });
    for (const workspace of workspaces) {
      for (const site of workspace.sites) {
        await this.jobs.enqueue(workspace.id, 'internal-links-scan', { siteId: site.id, limit: 50 }).catch(() => undefined);
      }
    }
  }

  @Cron('0 0 5 * * *')
  async scheduleDueExperimentEvaluation() {
    const due = await this.prisma.seoExperiment.findMany({
      where: { status: 'RUNNING', evaluateAfter: { lte: new Date() }, workspace: { automationPaused: false } },
      select: { id: true, workspaceId: true },
      take: 500,
    });
    for (const experiment of due) {
      await this.jobs.enqueue(experiment.workspaceId, 'experiment-evaluate', { experimentId: experiment.id }).catch(() => undefined);
    }
  }

}
