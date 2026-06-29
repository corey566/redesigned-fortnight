import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { GoogleOAuthService } from './google-oauth.service';
import { IntegrationStoreService } from './integration-store.service';

@Injectable()
export class GoogleAnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleOAuthService,
    private readonly integrations: IntegrationStoreService,
  ) {}

  async configure(workspaceId: string, siteId: string, propertyId: string) {
    await this.requireSite(workspaceId, siteId);
    const integration = await this.integrations.get(workspaceId, 'GOOGLE_ANALYTICS');
    const config = (integration.config ?? {}) as Record<string, any>;
    const properties = { ...(config.properties ?? {}), [siteId]: propertyId.replace(/^properties\//, '') };
    return this.integrations.upsert({
      workspaceId,
      type: 'GOOGLE_ANALYTICS',
      provider: 'google',
      name: integration.name,
      status: 'CONNECTED',
      config: { ...config, properties },
    });
  }

  async runReport(workspaceId: string, siteId: string, report: Record<string, unknown>) {
    const propertyId = await this.propertyForSite(workspaceId, siteId);
    const { token } = await this.google.accessToken(workspaceId, 'GOOGLE_ANALYTICS');
    return this.request(
      `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
      token,
      report,
    );
  }

  async sync(input: { workspaceId: string; siteId: string; startDate?: string; endDate?: string; limit?: number }) {
    const propertyId = await this.propertyForSite(input.workspaceId, input.siteId);
    const { token, integration } = await this.google.accessToken(input.workspaceId, 'GOOGLE_ANALYTICS');
    const endDate = input.endDate ?? 'yesterday';
    const startDate = input.startDate ?? '30daysAgo';
    const syncRun = await this.prisma.integrationSyncRun.create({
      data: {
        workspaceId: input.workspaceId,
        integrationId: integration.id,
        operation: 'google-analytics-sync',
        status: 'RUNNING',
        input: { siteId: input.siteId, propertyId, startDate, endDate },
        startedAt: new Date(),
      },
    });
    try {
      const response = await this.request(
        `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
        token,
        {
          dateRanges: [{ startDate, endDate }],
          dimensions: [{ name: 'date' }, { name: 'landingPagePlusQueryString' }, { name: 'sessionDefaultChannelGroup' }],
          metrics: [
            { name: 'sessions' },
            { name: 'activeUsers' },
            { name: 'screenPageViews' },
            { name: 'engagementRate' },
            { name: 'averageSessionDuration' },
          ],
          limit: String(input.limit ?? 100000),
          keepEmptyRows: false,
        },
      ) as Record<string, any>;
      const dimensionHeaders = (response.dimensionHeaders ?? []).map((header: any) => String(header.name));
      const metricHeaders = (response.metricHeaders ?? []).map((header: any) => String(header.name));
      let stored = 0;
      for (const row of response.rows ?? []) {
        const dimensions = Object.fromEntries(
          dimensionHeaders.map((name: string, index: number) => [name, row.dimensionValues?.[index]?.value ?? '']),
        );
        const dateText = this.gaDate(String(dimensions.date ?? ''));
        delete dimensions.date;
        const metrics = Object.fromEntries(
          metricHeaders.map((name: string, index: number) => [name, this.numeric(row.metricValues?.[index]?.value)]),
        );
        const dimensionKey = createHash('sha256').update(JSON.stringify(dimensions)).digest('hex');
        await this.prisma.analyticsMetric.upsert({
          where: {
            siteId_source_date_dimensionKey: {
              siteId: input.siteId,
              source: 'google_analytics',
              date: new Date(`${dateText}T00:00:00.000Z`),
              dimensionKey,
            },
          },
          update: { dimensions, metrics },
          create: {
            workspaceId: input.workspaceId,
            siteId: input.siteId,
            source: 'google_analytics',
            date: new Date(`${dateText}T00:00:00.000Z`),
            dimensionKey,
            dimensions,
            metrics,
          },
        });
        stored++;
      }
      await this.prisma.integration.update({ where: { id: integration.id }, data: { lastSyncAt: new Date(), status: 'CONNECTED', lastError: null } });
      await this.prisma.integrationSyncRun.update({
        where: { id: syncRun.id },
        data: { status: 'SUCCEEDED', metrics: { rows: response.rowCount ?? response.rows?.length ?? 0, stored }, finishedAt: new Date() },
      });
      return { propertyId, startDate, endDate, stored };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.integration.update({ where: { id: integration.id }, data: { status: 'ERROR', lastError: message } });
      await this.prisma.integrationSyncRun.update({ where: { id: syncRun.id }, data: { status: 'FAILED', error: message, finishedAt: new Date() } });
      throw error;
    }
  }

  private async propertyForSite(workspaceId: string, siteId: string) {
    await this.requireSite(workspaceId, siteId);
    const integration = await this.integrations.get(workspaceId, 'GOOGLE_ANALYTICS');
    const propertyId = (integration.config as Record<string, any>)?.properties?.[siteId];
    if (!propertyId) throw new NotFoundException('Google Analytics property is not mapped to this site');
    return String(propertyId);
  }

  private async requireSite(workspaceId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }

  private async request(url: string, token: string, body: Record<string, unknown>) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    const json = text ? JSON.parse(text) : {};
    if (!response.ok) throw new BadGatewayException(`Google Analytics API failed (${response.status}): ${json.error?.message ?? text}`);
    return json;
  }

  private gaDate(value: string) {
    if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    return new Date().toISOString().slice(0, 10);
  }

  private numeric(value: unknown) {
    const n = Number(value ?? 0);
    return Number.isFinite(n) ? n : 0;
  }
}
