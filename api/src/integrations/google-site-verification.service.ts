import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { GoogleOAuthService } from './google-oauth.service';
import { CloudflareService } from './cloudflare.service';
import { SearchConsoleService } from './search-console.service';

@Injectable()
export class GoogleSiteVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleOAuthService,
    private readonly cloudflare: CloudflareService,
    private readonly searchConsole: SearchConsoleService,
  ) {}

  list(workspaceId: string) {
    return this.prisma.siteVerification.findMany({
      where: { workspaceId },
      include: { site: { select: { id: true, name: true, hostname: true, url: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createToken(workspaceId: string, siteId: string, method: 'DNS_TXT' | 'DNS_CNAME' = 'DNS_TXT') {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    if (!['DNS_TXT', 'DNS_CNAME'].includes(method)) throw new BadRequestException('Only DNS verification is automated');
    const { token } = await this.google.accessToken(workspaceId, 'SITE_VERIFICATION');
    const body = {
      site: { identifier: site.hostname, type: 'INET_DOMAIN' },
      verificationMethod: method,
    };
    const response = await fetch('https://www.googleapis.com/siteVerification/v1/token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await response.json() as Record<string, any>;
    if (!response.ok) throw new BadGatewayException(`Google verification token request failed (${response.status}): ${json.error?.message ?? response.statusText}`);
    return this.prisma.siteVerification.upsert({
      where: { siteId_provider_method: { siteId, provider: 'google', method } },
      update: { token: String(json.token ?? ''), status: 'TOKEN_CREATED', raw: json, error: null },
      create: { workspaceId, siteId, provider: 'google', method, token: String(json.token ?? ''), status: 'TOKEN_CREATED', raw: json },
    });
  }

  async configureCloudflareDns(workspaceId: string, verificationId: string, zoneId: string) {
    const verification = await this.prisma.siteVerification.findFirst({
      where: { id: verificationId, workspaceId },
      include: { site: true },
    });
    if (!verification) throw new NotFoundException('Verification request not found');
    if (!verification.token) throw new BadRequestException('Create a verification token first');
    const type = verification.method === 'DNS_CNAME' ? 'CNAME' : 'TXT';
    let name = verification.site.hostname;
    let content = verification.token;
    if (type === 'CNAME') {
      const parts = verification.token.split(' ');
      if (parts.length >= 2) [name, content] = parts;
    }
    const result: any = await this.cloudflare.upsertDnsRecord(workspaceId, {
      zoneId,
      type,
      name,
      content,
      ttl: 300,
      proxied: false,
    });
    const recordId = String(result?.result?.id ?? '');
    return this.prisma.siteVerification.update({
      where: { id: verification.id },
      data: { dnsRecordId: recordId || null, status: 'DNS_CONFIGURED', raw: { ...((verification.raw as any) ?? {}), cloudflare: result }, error: null },
    });
  }

  async verify(workspaceId: string, verificationId: string) {
    const verification = await this.prisma.siteVerification.findFirst({
      where: { id: verificationId, workspaceId },
      include: { site: true },
    });
    if (!verification) throw new NotFoundException('Verification request not found');
    const { token } = await this.google.accessToken(workspaceId, 'SITE_VERIFICATION');
    const response = await fetch(`https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=${encodeURIComponent(verification.method)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ site: { identifier: verification.site.hostname, type: 'INET_DOMAIN' } }),
    });
    const json = await response.json() as Record<string, any>;
    if (!response.ok) {
      await this.prisma.siteVerification.update({ where: { id: verification.id }, data: { status: 'FAILED', error: json.error?.message ?? response.statusText, raw: { ...((verification.raw as any) ?? {}), verificationResponse: json } } });
      throw new BadGatewayException(`Google site verification failed (${response.status}): ${json.error?.message ?? response.statusText}`);
    }
    return this.prisma.siteVerification.update({
      where: { id: verification.id },
      data: { status: 'VERIFIED', error: null, raw: { ...((verification.raw as any) ?? {}), verificationResponse: json } },
    });
  }
  async completeRegistration(workspaceId: string, verificationId: string, sitemapUrl?: string) {
    const verification = await this.verify(workspaceId, verificationId);
    const row = await this.prisma.siteVerification.findFirst({
      where: { id: verificationId, workspaceId },
      include: { site: true },
    });
    if (!row) throw new NotFoundException('Verification request not found');
    const property = `sc-domain:${row.site.hostname}`;
    await this.searchConsole.addProperty(workspaceId, property);
    await this.searchConsole.configure(workspaceId, row.siteId, property);
    const submittedSitemap = sitemapUrl
      ? await this.searchConsole.submitSitemap(workspaceId, row.siteId, sitemapUrl)
      : null;
    const updated = await this.prisma.siteVerification.update({
      where: { id: row.id },
      data: {
        status: 'REGISTERED',
        raw: {
          ...((row.raw as Record<string, unknown>) ?? {}),
          searchConsoleProperty: property,
          sitemap: submittedSitemap,
          registeredAt: new Date().toISOString(),
        },
      },
    });
    return { verification, property, sitemap: submittedSitemap, record: updated };
  }

}
