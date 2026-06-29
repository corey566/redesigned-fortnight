import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { jsonInput } from '../common/prisma-json';

interface ExperimentInput {
  siteId: string;
  contentItemId?: string;
  opportunityId?: string;
  name?: string;
  kind?: string;
  type?: string;
  hypothesis: string;
  successMetric: string;
  baseline?: Record<string, unknown>;
  action?: Record<string, unknown>;
  control?: Record<string, unknown>;
  variant?: Record<string, unknown>;
  evaluateAfter?: string;
}

@Injectable()
export class ExperimentsService {
  constructor(private readonly prisma: PrismaService) {}

  list(workspaceId: string) {
    return this.prisma.seoExperiment.findMany({
      where: { workspaceId },
      include: {
        site: { select: { id: true, name: true, url: true } },
        contentItem: { select: { id: true, title: true, slug: true } },
        opportunity: { select: { id: true, title: true, type: true, score: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async create(workspaceId: string, input: ExperimentInput) {
    if (!input.siteId || !input.hypothesis || !input.successMetric) {
      throw new BadRequestException('Site, hypothesis and success metric are required');
    }
    const site = await this.prisma.site.findFirst({ where: { id: input.siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');

    const kind = input.kind ?? input.type ?? 'CONTENT_CHANGE';
    return this.prisma.seoExperiment.create({
      data: {
        workspaceId,
        siteId: input.siteId,
        contentItemId: input.contentItemId,
        opportunityId: input.opportunityId,
        kind,
        hypothesis: input.hypothesis,
        successMetric: input.successMetric,
        baseline: jsonInput(input.baseline),
        action: jsonInput({
          name: input.name ?? input.hypothesis.slice(0, 80),
          ...(input.action ?? {}),
          control: input.control ?? {},
          variant: input.variant ?? {},
        }),
        evaluateAfter: input.evaluateAfter ? new Date(input.evaluateAfter) : undefined,
      },
    });
  }

  async start(workspaceId: string, id: string) {
    const row = await this.get(workspaceId, id);
    if (!['PLANNED', 'PAUSED'].includes(row.status)) {
      throw new BadRequestException('Only planned or paused experiments can start');
    }
    const baseline = Object.keys((row.baseline as Record<string, unknown>) ?? {}).length
      ? row.baseline
      : await this.readCurrentMetric(row.siteId, row.successMetric);
    return this.prisma.seoExperiment.update({
      where: { id },
      data: {
        status: 'RUNNING',
        startedAt: row.startedAt ?? new Date(),
        baseline: jsonInput(baseline),
        evaluateAfter: row.evaluateAfter ?? new Date(Date.now() + 28 * 24 * 60 * 60 * 1000),
      },
    });
  }

  async observe(workspaceId: string, id: string, input: { source: string; metrics: Record<string, number> }) {
    const row = await this.get(workspaceId, id);
    if (!input.source || !input.metrics || typeof input.metrics !== 'object') {
      throw new BadRequestException('Observation source and metrics are required');
    }
    const current = (row.outcome as Record<string, any>) ?? {};
    const observations = Array.isArray(current.observations) ? current.observations : [];
    observations.push({ source: input.source, metrics: input.metrics, observedAt: new Date().toISOString() });
    return this.prisma.seoExperiment.update({
      where: { id },
      data: { outcome: jsonInput({ ...current, observations: observations.slice(-100) }) },
    });
  }

  async evaluate(workspaceId: string, id: string) {
    const row = await this.get(workspaceId, id);
    const outcome = (row.outcome as Record<string, any>) ?? {};
    const observations = Array.isArray(outcome.observations) ? outcome.observations : [];
    const metric = row.successMetric;
    let values = observations
      .map((observation: any) => Number(observation?.metrics?.[metric]))
      .filter(Number.isFinite);

    if (!values.length) {
      const live = await this.readCurrentMetric(row.siteId, metric);
      const liveValue = Number((live as any)[metric]);
      if (Number.isFinite(liveValue)) values = [liveValue];
    }

    const baselineValue = Number((row.baseline as any)?.[metric]);
    if (!Number.isFinite(baselineValue) || !values.length) {
      return this.prisma.seoExperiment.update({
        where: { id },
        data: {
          outcome: jsonInput({ ...outcome, metric, samples: values.length, verdict: 'INCONCLUSIVE', message: 'A numeric baseline and at least one observation are required' }),
          evaluatedAt: new Date(),
        },
      });
    }

    const last = values[values.length - 1];
    const delta = last - baselineValue;
    const percent = baselineValue === 0 ? null : (delta / Math.abs(baselineValue)) * 100;
    const lowerIsBetter = /position|latency|load|error|bounce/i.test(metric);
    const adjusted = percent === null ? null : (lowerIsBetter ? -percent : percent);
    const threshold = 5;
    const verdict = adjusted === null
      ? 'INCONCLUSIVE'
      : adjusted > threshold
        ? 'WINNER'
        : adjusted < -threshold
          ? 'LOSER'
          : 'NEUTRAL';
    const score = adjusted === null ? null : Math.max(-100, Math.min(100, adjusted));

    const updated = await this.prisma.seoExperiment.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        score,
        evaluatedAt: new Date(),
        outcome: jsonInput({
          ...outcome,
          metric,
          samples: values.length,
          baseline: baselineValue,
          latest: last,
          delta,
          percent,
          lowerIsBetter,
          threshold,
          verdict,
          method: 'directional-change',
        }),
      },
    });
    await this.learn(workspaceId, row.kind, verdict, score ?? 0);
    return updated;
  }

  private async get(workspaceId: string, id: string) {
    const row = await this.prisma.seoExperiment.findFirst({ where: { id, workspaceId } });
    if (!row) throw new NotFoundException('Experiment not found');
    return row;
  }

  private async readCurrentMetric(siteId: string, metric: string) {
    const [search, analytics] = await Promise.all([
      this.prisma.searchMetric.findFirst({ where: { siteId }, orderBy: { date: 'desc' } }),
      this.prisma.analyticsMetric.findFirst({ where: { siteId }, orderBy: { date: 'desc' } }),
    ]);
    const analyticsMetrics = (analytics?.metrics as Record<string, unknown>) ?? {};
    return {
      clicks: search?.clicks ?? 0,
      impressions: search?.impressions ?? 0,
      ctr: search?.ctr ?? 0,
      position: search?.position ?? 0,
      ...analyticsMetrics,
      [metric]: (analyticsMetrics as any)[metric]
        ?? (search as any)?.[metric]
        ?? 0,
      capturedAt: new Date().toISOString(),
    };
  }

  private async learn(workspaceId: string, kind: string, verdict: string, score: number) {
    const existing = await this.prisma.learningProfile.findUnique({ where: { workspaceId } });
    const weights = { ...((existing?.weights as Record<string, number>) ?? {}) };
    const current = Number(weights[kind] ?? 1);
    const adjustment = verdict === 'WINNER' ? 0.05 : verdict === 'LOSER' ? -0.05 : 0;
    weights[kind] = Math.max(0.25, Math.min(2, current + adjustment));
    const evidence = { ...((existing?.evidence as Record<string, unknown>) ?? {}), lastExperiment: { kind, verdict, score, at: new Date().toISOString() } };
    await this.prisma.learningProfile.upsert({
      where: { workspaceId },
      update: { weights: jsonInput(weights), evidence: jsonInput(evidence), version: { increment: 1 } },
      create: { workspaceId, weights: jsonInput(weights), evidence: jsonInput(evidence) },
    });
  }
}
