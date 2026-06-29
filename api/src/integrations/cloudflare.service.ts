import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import { IntegrationStoreService } from './integration-store.service';

@Injectable()
export class CloudflareService {
  constructor(private readonly integrations: IntegrationStoreService) {}

  async connect(workspaceId: string, apiToken: string, zoneId?: string, zoneName?: string) {
    const verify = await this.cfRequest('/user/tokens/verify', apiToken);
    let resolvedZoneId = zoneId;
    if (!resolvedZoneId && zoneName) {
      const zones = await this.cfRequest(`/zones?name=${encodeURIComponent(zoneName)}&status=active&per_page=50`, apiToken) as any;
      resolvedZoneId = zones.result?.[0]?.id;
      if (!resolvedZoneId) throw new NotFoundException(`Cloudflare zone not found: ${zoneName}`);
    }
    return this.integrations.upsert({
      workspaceId,
      type: 'CLOUDFLARE',
      provider: 'cloudflare',
      name: 'Cloudflare',
      status: verify.success ? 'CONNECTED' : 'ERROR',
      config: { defaultZoneId: resolvedZoneId, defaultZoneName: zoneName },
      secrets: { apiToken },
    });
  }

  async listZones(workspaceId: string) {
    const { token } = await this.credentials(workspaceId);
    return this.cfRequest('/zones?status=active&per_page=100', token);
  }

  async listDnsRecords(workspaceId: string, zoneId?: string) {
    const { token, resolvedZoneId } = await this.credentials(workspaceId, zoneId);
    return this.cfRequest(`/zones/${resolvedZoneId}/dns_records?per_page=500`, token);
  }

  async upsertDnsRecord(workspaceId: string, input: {
    zoneId: string;
    type: string;
    name: string;
    content: string;
    proxied?: boolean;
    ttl?: number;
  }) {
    const { token } = await this.credentials(workspaceId, input.zoneId);
    const existing = await this.cfRequest(
      `/zones/${input.zoneId}/dns_records?type=${encodeURIComponent(input.type)}&name=${encodeURIComponent(input.name)}&per_page=10`,
      token,
    ) as any;
    const payload = {
      type: input.type,
      name: input.name,
      content: input.content,
      ttl: input.ttl ?? 1,
      ...(input.type !== 'MX' && input.type !== 'TXT' ? { proxied: input.proxied ?? false } : {}),
    };
    const record = existing.result?.[0];
    if (record) {
      return this.cfRequest(`/zones/${input.zoneId}/dns_records/${record.id}`, token, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return this.cfRequest(`/zones/${input.zoneId}/dns_records`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteDnsRecord(workspaceId: string, zoneId: string, recordId: string) {
    const { token } = await this.credentials(workspaceId, zoneId);
    return this.cfRequest(`/zones/${zoneId}/dns_records/${recordId}`, token, { method: 'DELETE' });
  }

  async getHttpsSettings(workspaceId: string, zoneId?: string) {
    const { token, resolvedZoneId } = await this.credentials(workspaceId, zoneId);
    const [ssl, alwaysUseHttps, automaticHttpsRewrites, universalSsl] = await Promise.all([
      this.cfRequest(`/zones/${resolvedZoneId}/settings/ssl`, token),
      this.cfRequest(`/zones/${resolvedZoneId}/settings/always_use_https`, token),
      this.cfRequest(`/zones/${resolvedZoneId}/settings/automatic_https_rewrites`, token),
      this.cfRequest(`/zones/${resolvedZoneId}/ssl/universal/settings`, token),
    ]);
    return { ssl, alwaysUseHttps, automaticHttpsRewrites, universalSsl };
  }

  async configureHttps(workspaceId: string, input: {
    zoneId: string;
    sslMode?: string;
    alwaysUseHttps?: boolean;
    automaticHttpsRewrites?: boolean;
    universalSsl?: boolean;
  }) {
    const { token } = await this.credentials(workspaceId, input.zoneId);
    const updates: Record<string, unknown> = {};
    if (input.sslMode !== undefined) {
      updates.ssl = await this.cfRequest(`/zones/${input.zoneId}/settings/ssl`, token, {
        method: 'PATCH', body: JSON.stringify({ value: input.sslMode }),
      });
    }
    if (input.alwaysUseHttps !== undefined) {
      updates.alwaysUseHttps = await this.cfRequest(`/zones/${input.zoneId}/settings/always_use_https`, token, {
        method: 'PATCH', body: JSON.stringify({ value: input.alwaysUseHttps ? 'on' : 'off' }),
      });
    }
    if (input.automaticHttpsRewrites !== undefined) {
      updates.automaticHttpsRewrites = await this.cfRequest(`/zones/${input.zoneId}/settings/automatic_https_rewrites`, token, {
        method: 'PATCH', body: JSON.stringify({ value: input.automaticHttpsRewrites ? 'on' : 'off' }),
      });
    }
    if (input.universalSsl !== undefined) {
      updates.universalSsl = await this.cfRequest(`/zones/${input.zoneId}/ssl/universal/settings`, token, {
        method: 'PATCH', body: JSON.stringify({ enabled: input.universalSsl }),
      });
    }
    return { zoneId: input.zoneId, updates };
  }

  private async credentials(workspaceId: string, zoneId?: string) {
    const integration = await this.integrations.get(workspaceId, 'CLOUDFLARE');
    const secrets = this.integrations.readSecrets(integration.secretsEncrypted) as Record<string, any>;
    const token = String(secrets.apiToken ?? '');
    if (!token) throw new NotFoundException('Cloudflare API token is unavailable');
    const resolvedZoneId = zoneId ?? String((integration.config as any)?.defaultZoneId ?? '');
    if (!resolvedZoneId) throw new NotFoundException('Cloudflare zone ID is required');
    return { token, resolvedZoneId, integration };
  }

  private async cfRequest(path: string, token: string, init: RequestInit = {}) {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
    const json = await response.json() as Record<string, any>;
    if (!response.ok || json.success === false) {
      const details = (json.errors ?? []).map((error: any) => error.message).join('; ');
      throw new BadGatewayException(`Cloudflare API failed (${response.status}): ${details || response.statusText}`);
    }
    return json;
  }
}
