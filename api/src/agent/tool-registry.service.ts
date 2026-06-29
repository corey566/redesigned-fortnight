import { Injectable } from '@nestjs/common';
import { RiskLevel } from '@prisma/client';
import { DashboardService } from '../dashboard/dashboard.service';
import { OpportunitiesService } from '../opportunities/opportunities.service';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../database/prisma.service';
import { AiTool } from '../ai/ai.types';
import { OnboardingService } from '../onboarding/onboarding.service';
import { SemanticService } from '../semantic/semantic.service';
import { DomainsService } from '../domains/domains.service';
import { BrandingService } from '../branding/branding.service';
import { DeploymentsService } from '../deployments/deployments.service';
import { InternalLinksService } from '../internal-links/internal-links.service';
import { ExperimentsService } from '../experiments/experiments.service';
import { MediaService } from '../media/media.service';
import { GoogleSiteVerificationService } from '../integrations/google-site-verification.service';

export type ToolContext = { workspaceId: string; userId: string };

@Injectable()
export class ToolRegistryService {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly opportunities: OpportunitiesService,
    private readonly jobs: JobsService,
    private readonly prisma: PrismaService,
    private readonly onboarding: OnboardingService,
    private readonly semantic: SemanticService,
    private readonly domains: DomainsService,
    private readonly branding: BrandingService,
    private readonly deployments: DeploymentsService,
    private readonly internalLinks: InternalLinksService,
    private readonly experiments: ExperimentsService,
    private readonly media: MediaService,
    private readonly siteVerification: GoogleSiteVerificationService,
  ) {}

  definitions(): AiTool[] {
    return [
      this.def('get_dashboard_summary', 'Read the current SEO, search performance, content, job and infrastructure summary', {
        type: 'object', properties: {}, additionalProperties: false,
      }),
      this.def('get_onboarding_status', 'Read the first-run setup checklist and recommended next step', {
        type: 'object', properties: {}, additionalProperties: false,
      }),
      this.def('search_workspace_memory', 'Search indexed workspace content, crawl evidence and documentation semantically', {
        type: 'object', required: ['query'], properties: {
          query: { type: 'string' }, siteId: { type: 'string' }, limit: { type: 'number' }, sourceTypes: { type: 'array', items: { type: 'string' } },
        }, additionalProperties: false,
      }),
      this.def('list_priority_opportunities', 'List current SEO opportunities ordered by score', {
        type: 'object', properties: {}, additionalProperties: false,
      }),
      this.def('queue_site_crawl', 'Queue a respectful crawl of a site or competitor', {
        type: 'object', required: ['targetUrl'], properties: {
          targetUrl: { type: 'string' }, siteId: { type: 'string' }, competitorId: { type: 'string' }, maxPages: { type: 'number' },
        }, additionalProperties: false,
      }),
      this.def('reindex_workspace_memory', 'Queue semantic indexing of current content, crawl evidence and help documentation', {
        type: 'object', properties: { siteId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('sync_search_console', 'Import current Google Search Console data for a mapped site', {
        type: 'object', required: ['siteId'], properties: {
          siteId: { type: 'string' }, startDate: { type: 'string' }, endDate: { type: 'string' },
        }, additionalProperties: false,
      }),
      this.def('sync_google_analytics', 'Import current Google Analytics data for a mapped site', {
        type: 'object', required: ['siteId'], properties: {
          siteId: { type: 'string' }, startDate: { type: 'string' }, endDate: { type: 'string' },
        }, additionalProperties: false,
      }),
      this.def('generate_content_refresh', 'Create a grounded refresh proposal for one content item without publishing it', {
        type: 'object', required: ['contentId'], properties: {
          contentId: { type: 'string' }, instructions: { type: 'string' }, sourceUrls: { type: 'array', items: { type: 'string' } },
        }, additionalProperties: false,
      }),
      this.def('plan_supporting_site', 'Create a useful independent site or subdomain recommendation from evidence', {
        type: 'object', required: ['topic'], properties: {
          mainSiteId: { type: 'string' }, topic: { type: 'string' }, audience: { type: 'string' }, parentDomain: { type: 'string' }, deploymentType: { type: 'string', enum: ['root', 'subdomain'] },
        }, additionalProperties: false,
      }),
      this.def('create_site_from_plan', 'Create a draft site record from an approved domain plan', {
        type: 'object', required: ['planId'], properties: { planId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('search_licensed_images', 'Search a connected licensed stock-image provider', {
        type: 'object', required: ['provider', 'query'], properties: {
          provider: { type: 'string', enum: ['pexels', 'unsplash'] }, query: { type: 'string' }, orientation: { type: 'string' }, page: { type: 'number' }, perPage: { type: 'number' },
        }, additionalProperties: false,
      }),
      this.def('generate_site_image', 'Queue a local image-generation task through the connected ComfyUI provider', {
        type: 'object', required: ['prompt'], properties: {
          siteId: { type: 'string' }, contentItemId: { type: 'string' }, prompt: { type: 'string' }, negativePrompt: { type: 'string' }, width: { type: 'number' }, height: { type: 'number' }, purpose: { type: 'string' },
        }, additionalProperties: false,
      }),
      this.def('generate_brand_kit', 'Generate an accessible brand kit and deterministic SVG assets for a site', {
        type: 'object', required: ['siteId'], properties: { siteId: { type: 'string' }, instructions: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('scan_internal_links', 'Queue DOM-aware internal-link suggestions for a site', {
        type: 'object', required: ['siteId'], properties: { siteId: { type: 'string' }, limit: { type: 'number' } }, additionalProperties: false,
      }),
      this.def('verify_rendered_page', 'Queue a rendered-page check after publishing or deployment', {
        type: 'object', required: ['siteId'], properties: { siteId: { type: 'string' }, contentItemId: { type: 'string' }, url: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('preview_site_deployment', 'Preview the signed manifest and rendered files without deploying', {
        type: 'object', required: ['siteId', 'serverId', 'templateId'], properties: { siteId: { type: 'string' }, serverId: { type: 'string' }, templateId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('deploy_site', 'Deploy an approved site through the restricted remote agent', {
        type: 'object', required: ['siteId', 'serverId', 'templateId'], properties: { siteId: { type: 'string' }, serverId: { type: 'string' }, templateId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('create_deployment_snapshot', 'Create a recoverable snapshot of a deployed site', {
        type: 'object', required: ['deploymentId'], properties: { deploymentId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('rollback_site_deployment', 'Restore a site deployment from a selected snapshot', {
        type: 'object', required: ['deploymentId', 'snapshotId'], properties: { deploymentId: { type: 'string' }, snapshotId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('complete_google_site_setup', 'Verify DNS ownership, add the Search Console property and optionally submit its sitemap', {
        type: 'object', required: ['verificationId'], properties: { verificationId: { type: 'string' }, sitemapUrl: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('evaluate_experiment', 'Evaluate a stored SEO experiment from its recorded observations', {
        type: 'object', required: ['experimentId'], properties: { experimentId: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('submit_indexnow_urls', 'Submit changed URLs to IndexNow', {
        type: 'object', required: ['urls'], properties: { urls: { type: 'array', items: { type: 'string' }, minItems: 1 } }, additionalProperties: false,
      }),
      this.def('analyze_opportunities', 'Compare the latest main-site and competitor crawls and create opportunities', {
        type: 'object', properties: {}, additionalProperties: false,
      }),
      this.def('pause_automations', 'Pause all mutation automations in the workspace', {
        type: 'object', properties: { reason: { type: 'string' } }, additionalProperties: false,
      }),
      this.def('resume_automations', 'Resume workspace automations', {
        type: 'object', properties: {}, additionalProperties: false,
      }),
    ];
  }

  risk(name: string): { risk: RiskLevel; mutation: boolean } {
    const map: Record<string, [RiskLevel, boolean]> = {
      get_dashboard_summary: ['READ', false],
      get_onboarding_status: ['READ', false],
      search_workspace_memory: ['READ', false],
      list_priority_opportunities: ['READ', false],
      queue_site_crawl: ['LOW', true],
      reindex_workspace_memory: ['LOW', true],
      sync_search_console: ['LOW', true],
      sync_google_analytics: ['LOW', true],
      generate_content_refresh: ['MEDIUM', true],
      plan_supporting_site: ['MEDIUM', true],
      create_site_from_plan: ['HIGH', true],
      search_licensed_images: ['READ', false],
      generate_site_image: ['MEDIUM', true],
      generate_brand_kit: ['MEDIUM', true],
      scan_internal_links: ['LOW', true],
      verify_rendered_page: ['LOW', true],
      preview_site_deployment: ['READ', false],
      deploy_site: ['HIGH', true],
      create_deployment_snapshot: ['MEDIUM', true],
      rollback_site_deployment: ['HIGH', true],
      complete_google_site_setup: ['HIGH', true],
      evaluate_experiment: ['LOW', true],
      submit_indexnow_urls: ['MEDIUM', true],
      analyze_opportunities: ['LOW', true],
      pause_automations: ['HIGH', true],
      resume_automations: ['HIGH', true],
    };
    const [risk, mutation] = map[name] ?? ['CRITICAL', true];
    return { risk, mutation };
  }

  async execute(name: string, args: any, ctx: ToolContext) {
    if (name === 'get_dashboard_summary') return this.dashboard.overview(ctx.workspaceId);
    if (name === 'get_onboarding_status') return this.onboarding.get(ctx.workspaceId);
    if (name === 'search_workspace_memory') return this.semantic.search(ctx.workspaceId, { query: args.query, limit: args.limit, siteId: args.siteId, sourceTypes: args.sourceTypes });
    if (name === 'list_priority_opportunities') return this.opportunities.list(ctx.workspaceId);
    if (name === 'queue_site_crawl') return this.jobs.enqueue(ctx.workspaceId, 'crawl', args);
    if (name === 'reindex_workspace_memory') return this.jobs.enqueue(ctx.workspaceId, 'memory-reindex', args);
    if (name === 'sync_search_console') return this.jobs.enqueue(ctx.workspaceId, 'search-console-sync', args);
    if (name === 'sync_google_analytics') return this.jobs.enqueue(ctx.workspaceId, 'analytics-sync', args);
    if (name === 'generate_content_refresh') return this.jobs.enqueue(ctx.workspaceId, 'content-refresh', args);
    if (name === 'plan_supporting_site') return this.domains.plan(ctx.workspaceId, args);
    if (name === 'create_site_from_plan') return this.domains.createSiteFromPlan(ctx.workspaceId, args.planId);
    if (name === 'search_licensed_images') return this.media.search(ctx.workspaceId, args);
    if (name === 'generate_site_image') return this.jobs.enqueue(ctx.workspaceId, 'image-generate', args);
    if (name === 'generate_brand_kit') return this.branding.generate(ctx.workspaceId, args.siteId, args.instructions);
    if (name === 'scan_internal_links') return this.jobs.enqueue(ctx.workspaceId, 'internal-links-scan', args);
    if (name === 'verify_rendered_page') return this.jobs.enqueue(ctx.workspaceId, 'rendered-verify', args);
    if (name === 'preview_site_deployment') return this.deployments.preview(ctx.workspaceId, args);
    if (name === 'deploy_site') return this.deployments.deploy(ctx.workspaceId, args);
    if (name === 'create_deployment_snapshot') return this.deployments.snapshot(ctx.workspaceId, args.deploymentId);
    if (name === 'rollback_site_deployment') return this.deployments.rollback(ctx.workspaceId, args.deploymentId, args.snapshotId);
    if (name === 'complete_google_site_setup') return this.siteVerification.completeRegistration(ctx.workspaceId, args.verificationId, args.sitemapUrl);
    if (name === 'evaluate_experiment') return this.experiments.evaluate(ctx.workspaceId, args.experimentId);
    if (name === 'submit_indexnow_urls') return this.jobs.enqueue(ctx.workspaceId, 'indexnow-submit', args);
    if (name === 'analyze_opportunities') return this.jobs.enqueue(ctx.workspaceId, 'analyze-opportunities', {});
    if (name === 'pause_automations') return this.prisma.workspace.update({ where: { id: ctx.workspaceId }, data: { automationPaused: true } });
    if (name === 'resume_automations') return this.prisma.workspace.update({ where: { id: ctx.workspaceId }, data: { automationPaused: false } });
    throw new Error(`Unknown tool: ${name}`);
  }

  private def(name: string, description: string, parameters: Record<string, unknown>): AiTool {
    return { type: 'function', function: { name, description, parameters } };
  }
}
