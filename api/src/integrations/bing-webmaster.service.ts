import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { IntegrationStoreService } from './integration-store.service';

@Injectable()
export class BingWebmasterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationStoreService,
  ) {}

  async connect(workspaceId: string, apiKey: string, siteUrl?: string) {
    const sites = await this.call('GetUserSites', apiKey, {});
    return this.integrations.upsert({
      workspaceId,
      type: 'BING_WEBMASTER',
      provider: 'bing',
      name: 'Bing Webmaster Tools',
      status: 'CONNECTED',
      config: { defaultSiteUrl: siteUrl, discoveredSites: sites },
      secrets: { apiKey },
    });
  }

  async listSites(workspaceId: string) {
    const { apiKey } = await this.credentials(workspaceId);
    return this.call('GetUserSites', apiKey, {});
  }

  async sync(workspaceId: string, siteId: string, siteUrl?: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    const { apiKey, integration } = await this.credentials(workspaceId);
    const url = siteUrl ?? String((integration.config as any)?.defaultSiteUrl ?? site.url);
    const run = await this.prisma.integrationSyncRun.create({
      data: {
        workspaceId,
        integrationId: integration.id,
        operation: 'bing-webmaster-sync',
        status: 'RUNNING',
        input: { siteId, siteUrl: url },
        startedAt: new Date(),
      },
    });
    try {
      const stats = await this.call('GetRankAndTrafficStats', apiKey, { siteUrl: url });
      await this.prisma.integrationSyncRun.update({
        where: { id: run.id },
        data: { status: 'SUCCEEDED', metrics: { siteUrl: url, stats }, finishedAt: new Date() },
      });
      await this.prisma.integration.update({ where: { id: integration.id }, data: { status: 'CONNECTED', lastSyncAt: new Date(), lastError: null } });
      return { siteUrl: url, stats };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.integrationSyncRun.update({ where: { id: run.id }, data: { status: 'FAILED', error: message, finishedAt: new Date() } });
      await this.prisma.integration.update({ where: { id: integration.id }, data: { status: 'ERROR', lastError: message } });
      throw error;
    }
  }

  private async credentials(workspaceId: string) {
    const integration = await this.integrations.get(workspaceId, 'BING_WEBMASTER');
    const secrets = this.integrations.readSecrets(integration.secretsEncrypted) as Record<string, any>;
    const apiKey = String(secrets.apiKey ?? '');
    if (!apiKey) throw new NotFoundException('Bing Webmaster API key is unavailable');
    return { apiKey, integration };
  }

  private async call(method: string, apiKey: string, params: Record<string, string>) {
    const query = new URLSearchParams({ apikey: apiKey, ...params });
    const response = await fetch(`https://ssl.bing.com/webmaster/api.svc/json/${method}?${query}`, {
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    let json: any = text;
    try { json = JSON.parse(text); } catch { /* retain text */ }
    if (!response.ok) throw new BadGatewayException(`Bing Webmaster API failed (${response.status}): ${text}`);
    return json?.d ?? json;
  }
}
