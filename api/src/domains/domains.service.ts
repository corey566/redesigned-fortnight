import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { resolveAny } from 'dns/promises';
import { PrismaService } from '../database/prisma.service';
import { AiService } from '../ai/ai.service';

interface SitePlanInput {
  mainSiteId?: string;
  topic: string;
  audience?: string;
  parentDomain?: string;
  deploymentType?: 'root' | 'subdomain';
}

@Injectable()
export class DomainsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  list(workspaceId: string) {
    return this.prisma.domain.findMany({
      where: { workspaceId },
      include: {
        subdomains: true,
        sites: { select: { id: true, name: true, status: true, type: true, url: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  plans(workspaceId: string, status?: string) {
    return this.prisma.domainPlan.findMany({
      where: { workspaceId, ...(status ? { status } : {}) },
      include: { mainSite: { select: { id: true, name: true, hostname: true, url: true } } },
      orderBy: [{ confidence: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async add(
    workspaceId: string,
    input: {
      hostname: string;
      provider?: string;
      parentDomainId?: string;
      dnsZoneId?: string;
      registrar?: string;
      expiresAt?: string;
    },
  ) {
    const hostname = this.hostname(input.hostname);
    const parent = input.parentDomainId
      ? await this.prisma.domain.findFirst({ where: { id: input.parentDomainId, workspaceId } })
      : null;
    if (input.parentDomainId && !parent) throw new NotFoundException('Parent domain not found');

    return this.prisma.domain.upsert({
      where: { workspaceId_hostname: { workspaceId, hostname } },
      update: {
        provider: input.provider,
        parentDomainId: input.parentDomainId,
        dnsZoneId: input.dnsZoneId,
        registrar: input.registrar,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
      },
      create: {
        workspaceId,
        hostname,
        provider: input.provider,
        parentDomainId: input.parentDomainId,
        dnsZoneId: input.dnsZoneId,
        registrar: input.registrar,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
      },
    });
  }

  async check(workspaceId: string, value: string) {
    const hostname = this.hostname(value);
    const exists = await this.prisma.domain.findFirst({ where: { workspaceId, hostname } });
    let dns: unknown[] = [];
    try {
      dns = await resolveAny(hostname);
    } catch {
      // An unresolved hostname is a normal result while planning a new deployment.
    }
    return {
      hostname,
      registeredInWorkspace: Boolean(exists),
      dnsConfigured: dns.length > 0,
      dnsRecords: dns.slice(0, 20),
      availableForWorkspace: !exists,
    };
  }

  async plan(workspaceId: string, input: SitePlanInput) {
    this.assertSafeTopic(input.topic);
    if (!input.topic?.trim()) throw new BadRequestException('Topic is required');

    const mainSite = input.mainSiteId
      ? await this.prisma.site.findFirst({ where: { id: input.mainSiteId, workspaceId } })
      : await this.prisma.site.findFirst({ where: { workspaceId, isPrimary: true } });
    if (input.mainSiteId && !mainSite) throw new NotFoundException('Main site not found');

    const evidence = await this.prisma.opportunity.findMany({
      where: { workspaceId, status: { in: ['NEW', 'REVIEWED', 'APPROVED'] } },
      orderBy: { score: 'desc' },
      take: 20,
    });

    const reply = await this.ai.chat(workspaceId, [
      {
        role: 'system',
        content:
          'You plan independent, people-first websites. Recommend a separate site only when it serves a distinct audience and can stand on its own. Return strict JSON: {"rationale":string,"deploymentType":"root"|"subdomain","name":string,"shortNames":string[],"audience":string,"contentPillars":string[],"templateCategory":string,"risks":string[],"alternativeOnMainSite":string,"confidence":number}. Names must be short, meaningful, non-spammy, and contain no trademarks.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          mainSite: mainSite
            ? { name: mainSite.name, url: mainSite.url, topic: mainSite.topic }
            : null,
          requestedTopic: input.topic,
          audience: input.audience,
          parentDomain: input.parentDomain,
          deploymentType: input.deploymentType,
          opportunities: evidence.map((entry: any) => ({
            title: entry.title,
            type: entry.type,
            score: entry.score,
            reason: entry.reason,
          })),
        }),
      },
    ]);

    const parsed = this.parse(reply.content);
    const mode = input.deploymentType ?? (parsed.deploymentType === 'root' ? 'root' : 'subdomain');
    const parentDomain = input.parentDomain
      ? this.hostname(input.parentDomain)
      : mainSite?.hostname;
    if (mode === 'subdomain' && !parentDomain) {
      throw new BadRequestException('A parent domain is required for a subdomain plan');
    }

    const names = (Array.isArray(parsed.shortNames) ? parsed.shortNames : [])
      .map((value: unknown) => this.label(String(value)))
      .filter((value: string) => value.length > 0)
      .slice(0, 5);
    if (!names.length) names.push(this.label(input.topic) || 'guide');

    const hostnames: string[] = mode === 'subdomain'
      ? names.map((name: string) => `${name}.${parentDomain}`)
      : input.parentDomain
        ? [this.hostname(input.parentDomain)]
        : names.map((name: string) => (name.includes('.') ? name : `${name}.example`));
    const proposedHostname = hostnames[0];
    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 60)));

    return this.prisma.domainPlan.create({
      data: {
        workspaceId,
        mainSiteId: mainSite?.id,
        mode,
        topic: input.topic.trim(),
        parentDomain: parentDomain ?? null,
        proposedHostname,
        alternatives: hostnames.slice(1),
        confidence,
        rationale: {
          summary: String(parsed.rationale ?? 'Distinct topic and audience opportunity'),
          audience: input.audience ?? parsed.audience ?? null,
          contentPillars: Array.isArray(parsed.contentPillars) ? parsed.contentPillars : [],
          risks: Array.isArray(parsed.risks) ? parsed.risks : [],
          alternativeOnMainSite: parsed.alternativeOnMainSite ?? null,
        },
        config: {
          name: parsed.name ?? input.topic,
          templateCategory: parsed.templateCategory ?? 'knowledge-hub',
          provider: reply.provider,
          model: reply.model,
        },
      },
    });
  }

  async approve(workspaceId: string, planId: string, hostnameValue?: string) {
    const plan = await this.prisma.domainPlan.findFirst({ where: { id: planId, workspaceId } });
    if (!plan) throw new NotFoundException('Domain plan not found');

    const hostname = this.hostname(hostnameValue || plan.proposedHostname);
    const allowed = [
      plan.proposedHostname,
      ...(Array.isArray(plan.alternatives) ? (plan.alternatives as string[]) : []),
    ];
    if (plan.mode !== 'root' && !allowed.includes(hostname)) {
      throw new BadRequestException('Choose the proposed hostname or one of its alternatives');
    }
    if (plan.mode === 'subdomain' && plan.parentDomain && hostname !== plan.parentDomain && !hostname.endsWith(`.${plan.parentDomain}`)) {
      throw new BadRequestException('The selected subdomain must belong to the planned parent domain');
    }

    const parent = plan.mode === 'subdomain' && plan.parentDomain
      ? await this.prisma.domain.upsert({
          where: { workspaceId_hostname: { workspaceId, hostname: plan.parentDomain } },
          update: {},
          create: { workspaceId, hostname: plan.parentDomain, status: 'ACTIVE' },
        })
      : null;

    const domain = await this.prisma.domain.upsert({
      where: { workspaceId_hostname: { workspaceId, hostname } },
      update: { status: 'RESERVED', parentDomainId: parent?.id },
      create: {
        workspaceId,
        hostname,
        status: 'RESERVED',
        parentDomainId: parent?.id,
      },
    });

    const config = { ...((plan.config as Record<string, unknown>) ?? {}), selectedDomainId: domain.id };
    const updated = await this.prisma.domainPlan.update({
      where: { id: plan.id },
      data: { proposedHostname: hostname, status: 'APPROVED', config },
    });
    return { plan: updated, domain };
  }

  async createSiteFromPlan(workspaceId: string, planId: string) {
    const plan = await this.prisma.domainPlan.findFirst({ where: { id: planId, workspaceId } });
    if (!plan) throw new NotFoundException('Domain plan not found');
    if (plan.status !== 'APPROVED' && plan.status !== 'SITE_CREATED') {
      throw new BadRequestException('Approve the domain plan before creating a site');
    }
    const config = (plan.config as Record<string, any>) ?? {};
    const domain = config.selectedDomainId
      ? await this.prisma.domain.findFirst({ where: { id: String(config.selectedDomainId), workspaceId } })
      : await this.prisma.domain.findFirst({ where: { workspaceId, hostname: plan.proposedHostname } });
    if (!domain) throw new BadRequestException('The approved hostname is not reserved in domain inventory');

    const url = `https://${plan.proposedHostname}`;
    const existing = await this.prisma.site.findFirst({ where: { workspaceId, url } });
    if (existing) return { site: existing, plan, created: false };

    const site = await this.prisma.site.create({
      data: {
        workspaceId,
        domainId: domain.id,
        name: String(config.name ?? plan.topic),
        url,
        hostname: plan.proposedHostname,
        type: plan.mode === 'subdomain' ? 'NICHE_SUBDOMAIN' : 'NICHE_ROOT',
        status: 'DRAFT',
        topic: plan.topic,
        language: String(config.language ?? 'en'),
        metadata: {
          domainPlanId: plan.id,
          parentDomain: plan.parentDomain,
          templateCategory: config.templateCategory ?? 'knowledge-hub',
          rationale: plan.rationale,
        },
      },
    });
    const updatedPlan = await this.prisma.domainPlan.update({
      where: { id: plan.id },
      data: { status: 'SITE_CREATED', config: { ...config, siteId: site.id } },
    });
    await this.prisma.domain.update({ where: { id: domain.id }, data: { status: 'ASSIGNED' } });
    return { site, plan: updatedPlan, created: true };
  }

  private parse(value: string): Record<string, any> {
    try {
      return JSON.parse(value.replace(/^```json\s*|\s*```$/g, ''));
    } catch {
      return {};
    }
  }

  private hostname(value: string) {
    let normalized = value.trim().toLowerCase();
    try {
      normalized = new URL(normalized.includes('://') ? normalized : `https://${normalized}`).hostname;
    } catch {
      // The regex below provides the user-facing validation error.
    }
    if (!/^(?=.{1,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(normalized)) {
      throw new BadRequestException('A valid hostname is required');
    }
    return normalized;
  }

  private label(value: string) {
    return value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
  }

  private assertSafeTopic(value: string) {
    if (/\b(casino|betting|gambling|porn|adult content|weapons|drugs|self[- ]harm)\b/i.test(value)) {
      throw new BadRequestException('Age-restricted or dangerous promotional niches are not supported');
    }
  }
}
