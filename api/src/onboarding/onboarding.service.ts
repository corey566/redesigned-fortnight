import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { AiService } from '../ai/ai.service';
import { JobsService } from '../jobs/jobs.service';
import { jsonInput } from '../common/prisma-json';

const STEP_DEFINITIONS = [
  { id: 'welcome', title: 'Welcome', description: 'Understand how the control plane, AI agent, and remote workers work.', required: true },
  { id: 'system', title: 'System check', description: 'Confirm database, queue, local AI, templates, and available servers.', required: true },
  { id: 'main-site', title: 'Connect the main site', description: 'Register the primary website and its public frontend URL.', required: true },
  { id: 'strapi', title: 'Connect Strapi', description: 'Map the blog content type, fields, media, and publishing behavior.', required: true },
  { id: 'ai', title: 'Configure AI', description: 'Use the built-in local model or connect an OpenAI-compatible provider.', required: true },
  { id: 'competitors', title: 'Add competitors', description: 'Add direct and search competitors for comparison.', required: true },
  { id: 'search-data', title: 'Connect search data', description: 'Connect Search Console, Analytics, Bing, and IndexNow where available.', required: false },
  { id: 'cloudflare', title: 'Connect DNS', description: 'Connect Cloudflare for domain verification, DNS, HTTPS, and subdomain deployment.', required: false },
  { id: 'servers', title: 'Register servers', description: 'Install remote agents on the main-site, crawler, AI, or niche-site servers.', required: false },
  { id: 'automation', title: 'Choose automation policy', description: 'Select advisory, approval, controlled, or autonomous operation.', required: true },
  { id: 'first-analysis', title: 'Run the first analysis', description: 'Sync content, crawl the main site and competitors, then build opportunities.', required: true },
  { id: 'complete', title: 'Ready', description: 'Review the initial report and open the command-center dashboard.', required: true },
] as const;

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService, private readonly ai: AiService, private readonly config: ConfigService, private readonly jobs: JobsService) {}

  async get(workspaceId: string) {
    const progress = await this.prisma.onboardingProgress.upsert({
      where: { workspaceId },
      update: {},
      create: { workspaceId },
    });
    const live = await this.liveStatus(workspaceId);
    (live as any).aiTested = Boolean((progress.discovered as any)?.aiHealth?.ok);
    const stored = (progress.steps ?? {}) as Record<string, any>;
    const steps = STEP_DEFINITIONS.map((definition) => ({
      ...definition,
      completed: Boolean(stored[definition.id]?.completed) || this.autoCompleted(definition.id, live),
      data: stored[definition.id]?.data ?? {},
    }));
    const requiredComplete = steps.filter((step) => step.required && step.id !== 'complete').every((step) => step.completed);
    const percent = Math.round((steps.filter((step) => step.completed).length / steps.length) * 100);
    return {
      ...progress,
      steps,
      live,
      requiredComplete,
      percent,
      recommendedNextStep: steps.find((step) => !step.completed)?.id ?? 'complete',
    };
  }

  async start(workspaceId: string, preferences: Record<string, unknown> = {}) {
    return this.prisma.onboardingProgress.upsert({
      where: { workspaceId },
      update: { status: 'IN_PROGRESS', currentStep: 'welcome', preferences: jsonInput(preferences), startedAt: new Date(), completedAt: null },
      create: { workspaceId, status: 'IN_PROGRESS', currentStep: 'welcome', preferences: jsonInput(preferences), startedAt: new Date() },
    });
  }

  async updateStep(workspaceId: string, step: string, completed = true, data: Record<string, unknown> = {}) {
    if (!STEP_DEFINITIONS.some((entry) => entry.id === step)) throw new ConflictException('Unknown onboarding step');
    const current = await this.prisma.onboardingProgress.upsert({
      where: { workspaceId }, update: {}, create: { workspaceId, status: 'IN_PROGRESS', startedAt: new Date() },
    });
    const steps = { ...((current.steps ?? {}) as Record<string, any>), [step]: { completed, data, updatedAt: new Date().toISOString() } };
    const next = STEP_DEFINITIONS[STEP_DEFINITIONS.findIndex((entry) => entry.id === step) + 1]?.id ?? 'complete';
    await this.prisma.onboardingProgress.update({
      where: { workspaceId },
      data: { status: 'IN_PROGRESS', currentStep: next, steps: jsonInput(steps) },
    });
    return this.get(workspaceId);
  }

  async discover(workspaceId: string) {
    const live = await this.liveStatus(workspaceId);
    const aiHealth = await this.ai.health(workspaceId);
    const discovered = { ...live, aiHealth, checkedAt: new Date().toISOString() };
    await this.prisma.onboardingProgress.upsert({
      where: { workspaceId },
      update: { discovered: jsonInput(discovered), status: 'IN_PROGRESS', startedAt: new Date() },
      create: { workspaceId, discovered: jsonInput(discovered), status: 'IN_PROGRESS', startedAt: new Date() },
    });
    return discovered;
  }

  async runInitialAnalysis(workspaceId: string, input: { mainSiteMaxPages?: number; competitorMaxPages?: number; competitorLimit?: number } = {}) {
    const primary = await this.prisma.site.findFirst({
      where: { workspaceId, OR: [{ isPrimary: true }, { type: 'MAIN' }] },
      orderBy: { isPrimary: 'desc' },
    });
    if (!primary) throw new ConflictException('Register the main site before running the initial analysis');
    return this.jobs.enqueue(workspaceId, 'initial-analysis', {
      siteId: primary.id,
      mainSiteMaxPages: Math.min(Math.max(Number(input.mainSiteMaxPages ?? 100), 1), 250),
      competitorMaxPages: Math.min(Math.max(Number(input.competitorMaxPages ?? 50), 1), 100),
      competitorLimit: Math.min(Math.max(Number(input.competitorLimit ?? 10), 1), 20),
    });
  }

  async complete(workspaceId: string) {
    const status = await this.get(workspaceId);
    if (!status.requiredComplete) {
      const missing = status.steps.filter((step: any) => step.required && !step.completed).map((step: any) => step.id);
      throw new ConflictException(`Complete required onboarding steps first: ${missing.join(', ')}`);
    }
    await this.prisma.onboardingProgress.update({
      where: { workspaceId },
      data: { status: 'COMPLETED', currentStep: 'complete', completedAt: new Date() },
    });
    return this.get(workspaceId);
  }

  async reset(workspaceId: string) {
    await this.prisma.onboardingProgress.upsert({
      where: { workspaceId },
      update: { status: 'NOT_STARTED', currentStep: 'welcome', steps: jsonInput({}), discovered: jsonInput({}), completedAt: null, startedAt: null },
      create: { workspaceId },
    });
    return this.get(workspaceId);
  }

  private async liveStatus(workspaceId: string) {
    const [sites, competitors, integrations, providers, servers, templates, jobs] = await Promise.all([
      this.prisma.site.findMany({ where: { workspaceId }, include: { cmsConnection: true } }),
      this.prisma.competitor.count({ where: { workspaceId, status: 'ACTIVE' } }),
      this.prisma.integration.findMany({ where: { workspaceId } }),
      this.prisma.aiProvider.count({ where: { workspaceId, enabled: true } }),
      this.prisma.server.count({ where: { workspaceId, status: 'ONLINE' } }),
      this.prisma.siteTemplate.count({ where: { enabled: true, OR: [{ workspaceId }, { workspaceId: null }] } }),
      this.prisma.jobRecord.count({ where: { workspaceId, status: 'SUCCEEDED' } }),
    ]);
    const primary = (sites as any[]).find((site) => site.isPrimary || site.type === 'MAIN');
    const connected = new Set((integrations as any[]).filter((row) => row.status === 'CONNECTED').map((row) => row.type));
    return {
      database: true,
      primarySite: Boolean(primary),
      primarySiteId: primary?.id ?? null,
      strapi: Boolean(primary?.cmsConnection && primary.cmsConnection.status === 'CONNECTED'),
      aiConfigured: providers > 0 || Boolean(this.config.get<string>('OLLAMA_BASE_URL')),
      aiProviderRecords: providers,
      internalAiEndpoint: this.config.get<string>('OLLAMA_BASE_URL') ?? null,
      competitors,
      searchConsole: connected.has('GOOGLE_SEARCH_CONSOLE'),
      analytics: connected.has('GOOGLE_ANALYTICS'),
      cloudflare: connected.has('CLOUDFLARE'),
      bing: connected.has('BING_WEBMASTER'),
      indexNow: connected.has('INDEXNOW'),
      onlineServers: servers,
      templates,
      completedJobs: jobs,
      firstAnalysisReady: await this.prisma.jobRecord.count({ where: { workspaceId, type: 'initial-analysis', status: 'SUCCEEDED' } }) > 0,
    };
  }

  private autoCompleted(step: string, live: Record<string, any>) {
    if (step === 'system') return live.database && live.templates > 0;
    if (step === 'main-site') return live.primarySite;
    if (step === 'strapi') return live.strapi;
    if (step === 'ai') return live.aiConfigured && live.aiTested;
    if (step === 'competitors') return live.competitors > 0;
    if (step === 'search-data') return live.searchConsole || live.bing;
    if (step === 'cloudflare') return live.cloudflare;
    if (step === 'servers') return live.onlineServers > 0;
    if (step === 'first-analysis') return live.firstAnalysisReady;
    return false;
  }
}
