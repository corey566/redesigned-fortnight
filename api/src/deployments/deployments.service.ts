import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'crypto';
import { readdir, readFile } from 'fs/promises';
import path from 'path';
import { PrismaService } from '../database/prisma.service';
import { InfrastructureService } from '../infrastructure/infrastructure.service';
import { DomainsService } from '../domains/domains.service';
import { BrandingService } from '../branding/branding.service';
import { CloudflareService } from '../integrations/cloudflare.service';
import { jsonInput } from '../common/prisma-json';

interface DeploymentInput {
  siteId: string;
  serverId: string;
  templateId: string;
}

@Injectable()
export class DeploymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly infrastructure: InfrastructureService,
    private readonly config: ConfigService,
    private readonly domains: DomainsService,
    private readonly branding: BrandingService,
    private readonly cloudflare: CloudflareService,
  ) {}

  listTemplates(workspaceId: string) {
    return this.prisma.siteTemplate.findMany({
      where: { enabled: true, OR: [{ workspaceId: null }, { workspaceId }] },
      select: { id: true, name: true, slug: true, category: true, version: true, description: true, manifest: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  list(workspaceId: string) {
    return this.prisma.siteDeployment.findMany({
      where: { site: { workspaceId } },
      include: {
        site: true,
        server: true,
        template: true,
        snapshots: { orderBy: { version: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async launchPlan(workspaceId: string, input: {
    planId: string;
    serverId: string;
    templateId?: string;
    provisionProxy?: boolean;
    brandingInstructions?: string;
    dns?: { zoneId: string; type?: 'A' | 'AAAA' | 'CNAME'; content: string; proxied?: boolean };
  }) {
    const created = await this.domains.createSiteFromPlan(workspaceId, input.planId);
    const site = created.site;
    let brand;
    try { brand = await this.branding.get(workspaceId, site.id); }
    catch { brand = await this.branding.generate(workspaceId, site.id, input.brandingInstructions); }

    const plan = await this.prisma.domainPlan.findFirst({ where: { id: input.planId, workspaceId } });
    if (!plan) throw new NotFoundException('Domain plan not found');
    const planConfig = (plan.config as Record<string, any>) ?? {};
    const template = input.templateId
      ? await this.prisma.siteTemplate.findFirst({ where: { id: input.templateId, enabled: true, OR: [{ workspaceId: null }, { workspaceId }] } })
      : await this.prisma.siteTemplate.findFirst({
          where: {
            enabled: true,
            AND: [
              { OR: [{ workspaceId: null }, { workspaceId }] },
              { OR: [
                { slug: String(planConfig.templateCategory ?? 'knowledge-hub') },
                { category: String(planConfig.templateCategory ?? 'knowledge-hub') },
              ] },
            ],
          } as any,
          orderBy: { createdAt: 'asc' },
        });
    if (!template) throw new NotFoundException('No enabled template matches the approved plan');

    let proxyCommand: unknown = null;
    if (input.provisionProxy !== false) {
      proxyCommand = await this.infrastructure.queueCommand(workspaceId, input.serverId, 'PROVISION_REVERSE_PROXY', { networkName: 'seo_proxy' });
    }

    let dnsResult: unknown = null;
    if (input.dns) {
      dnsResult = await this.cloudflare.upsertDnsRecord(workspaceId, {
        zoneId: input.dns.zoneId,
        type: input.dns.type ?? 'A',
        name: site.hostname,
        content: input.dns.content,
        proxied: input.dns.proxied ?? false,
      });
      await this.prisma.domain.updateMany({
        where: { workspaceId, hostname: site.hostname },
        data: { dnsZoneId: input.dns.zoneId, provider: 'cloudflare', status: 'DNS_CONFIGURED' },
      });
    }

    const deployment = await this.deploy(workspaceId, { siteId: site.id, serverId: input.serverId, templateId: template.id });
    return { plan, site, brand, template, proxyCommand, dnsResult, ...deployment };
  }

  async preview(workspaceId: string, input: DeploymentInput) {
    const context = await this.context(workspaceId, input);
    const files = await this.renderFiles(context);
    const manifest = this.manifest(context, files);
    return {
      manifest,
      files: files.map((file) => ({ path: file.path, sizeBytes: Buffer.byteLength(file.content) })),
      signature: this.sign(manifest),
    };
  }

  async deploy(workspaceId: string, input: DeploymentInput) {
    const context = await this.context(workspaceId, input);
    const files = await this.renderFiles(context);
    const manifest = this.manifest(context, files);
    const signature = this.sign(manifest);
    const deployment = await this.prisma.siteDeployment.create({
      data: {
        siteId: context.site.id,
        serverId: context.server.id,
        templateId: context.template.id,
        status: 'QUEUED',
        hostname: context.site.hostname,
        manifest,
        signature,
      },
    });
    await this.prisma.site.update({ where: { id: context.site.id }, data: { status: 'DEPLOYING' } });

    const command = await this.infrastructure.queueCommand(
      workspaceId,
      context.server.id,
      'APPLY_SITE_DEPLOYMENT',
      {
        deploymentId: deployment.id,
        directory: context.site.hostname,
        files: files.map((file) => ({
          path: file.path,
          contentBase64: Buffer.from(file.content).toString('base64'),
          sha256: this.hash(file.content),
          mode: file.mode,
        })),
        healthUrl: `https://${context.site.hostname}/health`,
        publicHealthRequired: false,
        manifestChecksum: (manifest as any).checksum,
      },
    );
    return { deployment, command };
  }

  async snapshot(workspaceId: string, deploymentId: string) {
    const deployment = await this.get(workspaceId, deploymentId);
    const version = (deployment.snapshots?.[0]?.version ?? 0) + 1;
    const storagePath = `.snapshots/${deployment.id}/v${version}`;
    const snapshot = await this.prisma.deploymentSnapshot.create({
      data: {
        deploymentId: deployment.id,
        version,
        label: `Manual snapshot v${version}`,
        manifest: jsonInput(deployment.manifest),
        files: jsonInput([]),
        status: 'QUEUED',
        checksum: this.hash(JSON.stringify(deployment.manifest)),
        storagePath,
      },
    });
    const command = await this.infrastructure.queueCommand(
      workspaceId,
      deployment.serverId,
      'CREATE_SITE_SNAPSHOT',
      {
        deploymentId: deployment.id,
        snapshotId: snapshot.id,
        directory: deployment.hostname,
        snapshotDirectory: storagePath,
      },
    );
    return { snapshot, command };
  }

  async rollback(workspaceId: string, deploymentId: string, snapshotId: string) {
    const deployment = await this.get(workspaceId, deploymentId);
    const snapshot = await this.prisma.deploymentSnapshot.findFirst({
      where: { id: snapshotId, deploymentId },
    });
    if (!snapshot) throw new NotFoundException('Snapshot not found');
    if (!snapshot.storagePath) throw new BadRequestException('Snapshot storage path is missing');

    await this.prisma.deploymentSnapshot.update({
      where: { id: snapshot.id },
      data: { status: 'RESTORING' },
    });
    const command = await this.infrastructure.queueCommand(
      workspaceId,
      deployment.serverId,
      'RESTORE_SITE_SNAPSHOT',
      {
        deploymentId: deployment.id,
        snapshotId: snapshot.id,
        directory: deployment.hostname,
        snapshotDirectory: snapshot.storagePath,
        healthUrl: `https://${deployment.hostname}/health`,
        publicHealthRequired: false,
      },
    );
    return { snapshot, command };
  }

  async remove(workspaceId: string, deploymentId: string) {
    const deployment = await this.get(workspaceId, deploymentId);
    const command = await this.infrastructure.queueCommand(
      workspaceId,
      deployment.serverId,
      'STOP_SITE_DEPLOYMENT',
      { deploymentId: deployment.id, directory: deployment.hostname },
    );
    return { deploymentId, command };
  }

  private async get(workspaceId: string, id: string) {
    const row = await this.prisma.siteDeployment.findFirst({
      where: { id, site: { workspaceId } },
      include: {
        snapshots: { orderBy: { version: 'desc' } },
        site: true,
        server: true,
        template: true,
      },
    });
    if (!row) throw new NotFoundException('Deployment not found');
    return row;
  }

  private async context(workspaceId: string, input: DeploymentInput) {
    const [site, server, template, brand] = await Promise.all([
      this.prisma.site.findFirst({ where: { id: input.siteId, workspaceId } }),
      this.prisma.server.findFirst({
        where: { id: input.serverId, workspaceId, status: { not: 'REVOKED' } },
      }),
      this.prisma.siteTemplate.findFirst({
        where: { id: input.templateId, OR: [{ workspaceId: null }, { workspaceId }], enabled: true },
      }),
      this.prisma.brandKit.findFirst({ where: { siteId: input.siteId, workspaceId, status: 'READY' } }),
    ]);
    if (!site) throw new NotFoundException('Site not found');
    if (!server) throw new NotFoundException('Server not found');
    if (!template) throw new NotFoundException('Template not found');
    if (!brand) throw new BadRequestException('Generate a ready brand kit before deployment');
    return { site, server, template, brand };
  }

  private manifest(context: any, files: { path: string; content: string; mode?: number }[]) {
    const tokens = (context.brand.tokens as any) ?? {};
    const strategy = (context.brand.strategy as any) ?? {};
    const data = {
      version: '1.0',
      createdAt: new Date().toISOString(),
      site: {
        id: context.site.id,
        name: context.site.name,
        hostname: context.site.hostname,
        url: context.site.url,
        topic: context.site.topic,
        language: context.site.language,
      },
      server: {
        id: context.server.id,
        hostname: context.server.hostname,
        managedRoot: context.server.managedRoot,
      },
      template: {
        id: context.template.id,
        slug: context.template.slug,
        version: context.template.version,
      },
      brand: {
        name: context.brand.name,
        tagline: strategy.tagline ?? '',
        colors: tokens.colors ?? {},
        typography: tokens.typography ?? {},
      },
      files: files.map((file) => ({
        path: file.path,
        sha256: this.hash(file.content),
        size: Buffer.byteLength(file.content),
      })),
    };
    return { ...data, checksum: this.hash(JSON.stringify(data)) };
  }

  private async renderFiles(context: any) {
    const templateRoot = this.config.get<string>('TEMPLATES_DIR', '/app/templates');
    const dir = path.resolve(templateRoot, context.template.slug);
    const root = `${path.resolve(templateRoot)}${path.sep}`;
    if (!dir.startsWith(root)) throw new BadRequestException('Invalid template path');

    const paths = await this.walk(dir);
    const strategy = (context.brand.strategy as any) ?? {};
    const tokens = (context.brand.tokens as any) ?? {};
    const colors = tokens.colors ?? {};
    const assets = (context.brand.assets as any) ?? {};
    const replacements: Record<string, string> = {
      SITE_NAME: context.brand.name,
      SITE_TAGLINE: strategy.tagline ?? '',
      SITE_HOSTNAME: context.site.hostname,
      SITE_URL: `https://${context.site.hostname}`,
      SITE_TOPIC: context.site.topic ?? '',
      SITE_LANGUAGE: context.site.language ?? 'en',
      PRIMARY_COLOR: colors.primary ?? '#2563EB',
      SECONDARY_COLOR: colors.secondary ?? '#0F172A',
      ACCENT_COLOR: colors.accent ?? '#14B8A6',
      BACKGROUND_COLOR: colors.background ?? '#F8FAFC',
      SURFACE_COLOR: colors.surface ?? '#FFFFFF',
      TEXT_COLOR: colors.text ?? '#0F172A',
      LOGO_SVG: Buffer.from(String(assets.logoSvg ?? '')).toString('base64'),
      FAVICON_SVG: Buffer.from(String(assets.faviconSvg ?? '')).toString('base64'),
    };

    const files: { path: string; content: string; mode?: number }[] = [];
    let total = 0;
    for (const file of paths) {
      const relative = path.relative(dir, file);
      if (relative === 'template.json') continue;
      let content = await readFile(file, 'utf8');
      for (const [key, value] of Object.entries(replacements)) {
        content = content.replaceAll(`{{${key}}}`, value);
      }
      const unresolved = content.match(/\{\{[A-Z][A-Z0-9_]*\}\}/g);
      if (unresolved?.length) {
        throw new BadRequestException(`Template ${relative} contains unresolved placeholders: ${[...new Set(unresolved)].join(', ')}`);
      }
      total += Buffer.byteLength(content);
      if (total > 5 * 1024 * 1024) {
        throw new BadRequestException('Rendered template exceeds the 5 MB deployment limit');
      }
      files.push({ path: relative, content, mode: relative.endsWith('.sh') ? 0o755 : 0o644 });
    }
    if (!files.some((file) => file.path === 'docker-compose.yml')) {
      throw new BadRequestException('Template is missing docker-compose.yml');
    }
    return files;
  }

  private async walk(dir: string): Promise<string[]> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      throw new NotFoundException(`Template files not found for ${path.basename(dir)}`);
    }
    const files: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files.push(...await this.walk(full));
      else if (entry.isFile()) files.push(full);
    }
    return files;
  }

  private sign(manifest: any) {
    return createHmac('sha256', this.config.getOrThrow<string>('AGENT_COMMAND_SECRET'))
      .update(JSON.stringify(manifest))
      .digest('hex');
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
