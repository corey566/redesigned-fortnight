import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { GoogleOAuthService } from './google-oauth.service';
import { IntegrationStoreService } from './integration-store.service';

@Injectable()
export class SearchConsoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleOAuthService,
    private readonly integrations: IntegrationStoreService,
  ) {}

  async listProperties(workspaceId: string) {
    const { token } = await this.google.accessToken(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    return this.request('https://www.googleapis.com/webmasters/v3/sites', token);
  }

  async configure(workspaceId: string, siteId: string, siteUrl: string) {
    await this.requireSite(workspaceId, siteId);
    const integration = await this.integrations.get(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const config = (integration.config ?? {}) as Record<string, any>;
    const properties = { ...(config.properties ?? {}), [siteId]: siteUrl };
    return this.integrations.upsert({
      workspaceId,
      type: 'GOOGLE_SEARCH_CONSOLE',
      provider: 'google',
      name: integration.name,
      status: 'CONNECTED',
      config: { ...config, properties },
    });
  }

  async addProperty(workspaceId: string, siteUrl: string) {
    const { token } = await this.google.accessToken(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}`;
    await this.request(endpoint, token, { method: 'PUT' });
    return { added: true, siteUrl };
  }

  async submitSitemap(workspaceId: string, siteId: string, sitemapUrl: string) {
    const siteUrl = await this.propertyForSite(workspaceId, siteId);
    const { token } = await this.google.accessToken(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/sitemaps/${encodeURIComponent(sitemapUrl)}`;
    await this.request(endpoint, token, { method: 'PUT' });
    return { submitted: true, siteUrl, sitemapUrl };
  }

  async inspect(workspaceId: string, siteId: string, inspectedUrl: string, languageCode = 'en-US') {
    const siteUrl = await this.propertyForSite(workspaceId, siteId);
    const { token } = await this.google.accessToken(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const response = await this.request(
      'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
      token,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ inspectionUrl: inspectedUrl, siteUrl, languageCode }),
      },
    ) as Record<string, any>;
    const result = response.inspectionResult?.indexStatusResult ?? {};
    return this.prisma.urlInspection.create({
      data: {
        workspaceId,
        siteId,
        inspectedUrl,
        verdict: result.verdict,
        coverageState: result.coverageState,
        indexingState: result.indexingState,
        robotsTxtState: result.robotsTxtState,
        lastCrawlTime: result.lastCrawlTime ? new Date(result.lastCrawlTime) : null,
        pageFetchState: result.pageFetchState,
        googleCanonical: result.googleCanonical,
        userCanonical: result.userCanonical,
        raw: response,
      },
    });
  }

  async sync(input: {
    workspaceId: string;
    siteId: string;
    startDate?: string;
    endDate?: string;
    dimensions?: string[];
    rowLimit?: number;
  }) {
    const siteUrl = await this.propertyForSite(input.workspaceId, input.siteId);
    const { token, integration } = await this.google.accessToken(input.workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const endDate = input.endDate ?? this.isoDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const startDate = input.startDate ?? this.isoDate(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
    const dimensions = input.dimensions?.length ? input.dimensions : ['date', 'page', 'query'];
    const syncRun = await this.prisma.integrationSyncRun.create({
      data: {
        workspaceId: input.workspaceId,
        integrationId: integration.id,
        operation: 'search-console-sync',
        status: 'RUNNING',
        input: { siteId: input.siteId, siteUrl, startDate, endDate, dimensions },
        startedAt: new Date(),
      },
    });
    try {
      const body = {
        startDate,
        endDate,
        dimensions,
        rowLimit: input.rowLimit ?? 25000,
        dataState: 'final',
        type: 'web',
      };
      const response = await this.request(
        `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
        token,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
      ) as { rows?: Array<{ keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number }> };
      let stored = 0;
      for (const row of response.rows ?? []) {
        const values = Object.fromEntries(dimensions.map((dimension, index) => [dimension, row.keys?.[index] ?? '']));
        const dateValue = values.date || startDate;
        const dimensionData = { ...values };
        delete dimensionData.date;
        const dimensionKey = createHash('sha256').update(JSON.stringify(dimensionData)).digest('hex');
        await this.prisma.searchMetric.upsert({
          where: {
            siteId_source_date_dimensionKey: {
              siteId: input.siteId,
              source: 'google_search_console',
              date: new Date(`${dateValue}T00:00:00.000Z`),
              dimensionKey,
            },
          },
          update: {
            dimensions: dimensionData,
            clicks: row.clicks ?? 0,
            impressions: row.impressions ?? 0,
            ctr: row.ctr ?? 0,
            position: row.position ?? 0,
          },
          create: {
            workspaceId: input.workspaceId,
            siteId: input.siteId,
            source: 'google_search_console',
            date: new Date(`${dateValue}T00:00:00.000Z`),
            dimensionKey,
            dimensions: dimensionData,
            clicks: row.clicks ?? 0,
            impressions: row.impressions ?? 0,
            ctr: row.ctr ?? 0,
            position: row.position ?? 0,
          },
        });
        stored++;
      }
      await this.prisma.integration.update({ where: { id: integration.id }, data: { lastSyncAt: new Date(), status: 'CONNECTED', lastError: null } });
      await this.prisma.integrationSyncRun.update({
        where: { id: syncRun.id },
        data: { status: 'SUCCEEDED', metrics: { rows: response.rows?.length ?? 0, stored }, finishedAt: new Date() },
      });
      return { siteUrl, startDate, endDate, dimensions, stored };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.integration.update({ where: { id: integration.id }, data: { status: 'ERROR', lastError: message } });
      await this.prisma.integrationSyncRun.update({ where: { id: syncRun.id }, data: { status: 'FAILED', error: message, finishedAt: new Date() } });
      throw error;
    }
  }

  private async propertyForSite(workspaceId: string, siteId: string) {
    await this.requireSite(workspaceId, siteId);
    const integration = await this.integrations.get(workspaceId, 'GOOGLE_SEARCH_CONSOLE');
    const config = integration.config as Record<string, any>;
    const siteUrl = config.properties?.[siteId];
    if (!siteUrl) throw new NotFoundException('Search Console property is not mapped to this site');
    return String(siteUrl);
  }

  private async requireSite(workspaceId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }

  private async request(url: string, token: string, init: RequestInit = {}) {
    const response = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init.headers ?? {}) },
    });
    if (response.status === 204) return {};
    const text = await response.text();
    const body = text ? JSON.parse(text) : {};
    if (!response.ok) throw new BadGatewayException(`Search Console API failed (${response.status}): ${body.error?.message ?? text}`);
    return body;
  }

  private isoDate(value: Date) {
    return value.toISOString().slice(0, 10);
  }
}
