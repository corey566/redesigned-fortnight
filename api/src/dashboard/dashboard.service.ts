import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(workspaceId: string) {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - 30);
    const previousSince = new Date(since);
    previousSince.setUTCDate(previousSince.getUTCDate() - 30);

    const [
      sites,
      competitors,
      opportunities,
      content,
      jobs,
      servers,
      integrations,
      recentActivity,
      currentSearch,
      previousSearch,
      analyticsRows,
    ] = await Promise.all([
      this.prisma.site.groupBy({ by: ['status'], where: { workspaceId }, _count: true }),
      this.prisma.competitor.count({ where: { workspaceId, status: 'ACTIVE' } }),
      this.prisma.opportunity.groupBy({ by: ['type', 'status'], where: { workspaceId }, _count: true }),
      this.prisma.contentItem.groupBy({ by: ['status'], where: { site: { workspaceId } }, _count: true }),
      this.prisma.jobRecord.groupBy({ by: ['status'], where: { workspaceId }, _count: true }),
      this.prisma.server.groupBy({ by: ['status'], where: { workspaceId }, _count: true }),
      this.prisma.integration.findMany({ where: { workspaceId }, select: { id: true, type: true, name: true, status: true, lastSyncAt: true, lastError: true } }),
      this.prisma.auditLog.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' }, take: 10 }),
      this.prisma.searchMetric.aggregate({
        where: { workspaceId, date: { gte: since } },
        _sum: { clicks: true, impressions: true },
        _avg: { ctr: true, position: true },
      }),
      this.prisma.searchMetric.aggregate({
        where: { workspaceId, date: { gte: previousSince, lt: since } },
        _sum: { clicks: true, impressions: true },
        _avg: { ctr: true, position: true },
      }),
      this.prisma.analyticsMetric.findMany({ where: { workspaceId, date: { gte: since } }, select: { metrics: true } }),
    ]);

    const latestMainCrawl = await this.prisma.crawlRun.findFirst({
      where: { workspaceId, site: { isPrimary: true }, status: 'SUCCEEDED' },
      orderBy: { finishedAt: 'desc' },
      include: { pages: true },
    });
    const pages = latestMainCrawl?.pages ?? [];
    const technicalIssues = pages.reduce(
      (sum: number, page: any) => sum + Number(!page.title) + Number(!page.metaDescription) + Number(!page.h1),
      0,
    );
    const analytics = analyticsRows.reduce((totals: Record<string, number>, row: any) => {
      for (const [key, value] of Object.entries((row.metrics ?? {}) as Record<string, unknown>)) {
        const number = Number(value ?? 0);
        if (Number.isFinite(number)) totals[key] = (totals[key] ?? 0) + number;
      }
      return totals;
    }, {});

    return {
      workspaceId,
      seoPerformance: {
        clicks: currentSearch._sum.clicks ?? 0,
        impressions: currentSearch._sum.impressions ?? 0,
        ctr: currentSearch._avg.ctr ?? 0,
        averagePosition: currentSearch._avg.position ?? 0,
        changes: {
          clicks: this.change(currentSearch._sum.clicks, previousSearch._sum.clicks),
          impressions: this.change(currentSearch._sum.impressions, previousSearch._sum.impressions),
          ctr: this.change(currentSearch._avg.ctr, previousSearch._avg.ctr),
          averagePosition: this.change(previousSearch._avg.position, currentSearch._avg.position),
        },
      },
      analytics,
      seoHealth: {
        score: Math.max(0, 100 - technicalIssues),
        pagesCrawled: pages.length,
        technicalIssues,
      },
      sites,
      competitors,
      opportunities,
      contentPipeline: content,
      jobs,
      servers,
      integrations,
      recentActivity,
      generatedAt: new Date().toISOString(),
    };
  }

  private change(current: number | null | undefined, previous: number | null | undefined) {
    const a = Number(current ?? 0);
    const b = Number(previous ?? 0);
    if (!b) return a ? 100 : 0;
    return ((a - b) / Math.abs(b)) * 100;
  }
}
