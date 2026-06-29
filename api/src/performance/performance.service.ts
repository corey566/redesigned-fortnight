import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    workspaceId: string,
    input: { siteId?: string; from?: string; to?: string; limit?: number },
  ) {
    if (input.siteId) await this.requireSite(workspaceId, input.siteId);
    const range = this.range(input.from, input.to);
    return this.prisma.searchMetric.findMany({
      where: {
        workspaceId,
        ...(input.siteId ? { siteId: input.siteId } : {}),
        ...(range ? { date: range } : {}),
      },
      orderBy: [{ date: 'desc' }, { impressions: 'desc' }],
      take: Math.min(input.limit ?? 1000, 5000),
    });
  }

  async analytics(
    workspaceId: string,
    input: { siteId?: string; from?: string; to?: string; limit?: number },
  ) {
    if (input.siteId) await this.requireSite(workspaceId, input.siteId);
    const range = this.range(input.from, input.to);
    return this.prisma.analyticsMetric.findMany({
      where: {
        workspaceId,
        ...(input.siteId ? { siteId: input.siteId } : {}),
        ...(range ? { date: range } : {}),
      },
      orderBy: { date: 'desc' },
      take: Math.min(input.limit ?? 1000, 5000),
    });
  }

  async inspections(workspaceId: string, siteId?: string) {
    if (siteId) await this.requireSite(workspaceId, siteId);
    return this.prisma.urlInspection.findMany({
      where: { workspaceId, ...(siteId ? { siteId } : {}) },
      orderBy: { inspectedAt: 'desc' },
      take: 500,
    });
  }

  syncRuns(workspaceId: string, integrationId?: string) {
    return this.prisma.integrationSyncRun.findMany({
      where: { workspaceId, ...(integrationId ? { integrationId } : {}) },
      include: { integration: { select: { id: true, type: true, name: true, status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  async summary(workspaceId: string, siteId?: string) {
    if (siteId) await this.requireSite(workspaceId, siteId);
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - 30);
    const [search, analyticsRows, inspections] = await Promise.all([
      this.prisma.searchMetric.aggregate({
        where: { workspaceId, ...(siteId ? { siteId } : {}), date: { gte: from } },
        _sum: { clicks: true, impressions: true },
        _avg: { ctr: true, position: true },
      }),
      this.prisma.analyticsMetric.findMany({
        where: { workspaceId, ...(siteId ? { siteId } : {}), date: { gte: from } },
        select: { metrics: true },
      }),
      this.prisma.urlInspection.groupBy({
        by: ['verdict'],
        where: { workspaceId, ...(siteId ? { siteId } : {}), inspectedAt: { gte: from } },
        _count: true,
      }),
    ]);
    const analytics = analyticsRows.reduce((acc: Record<string, number>, row: any) => {
      for (const [key, value] of Object.entries((row.metrics ?? {}) as Record<string, unknown>)) {
        const number = Number(value ?? 0);
        if (Number.isFinite(number)) acc[key] = (acc[key] ?? 0) + number;
      }
      return acc;
    }, {});
    return {
      periodDays: 30,
      search: {
        clicks: search._sum.clicks ?? 0,
        impressions: search._sum.impressions ?? 0,
        ctr: search._avg.ctr ?? 0,
        averagePosition: search._avg.position ?? 0,
      },
      analytics,
      inspections,
    };
  }

  private async requireSite(workspaceId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }

  private range(from?: string, to?: string) {
    if (!from && !to) return undefined;
    return {
      ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
    };
  }
}
