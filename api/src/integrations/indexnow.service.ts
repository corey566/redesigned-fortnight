import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { IntegrationStoreService } from './integration-store.service';

@Injectable()
export class IndexNowService {
  constructor(private readonly integrations: IntegrationStoreService) {}

  connect(workspaceId: string, key: string, endpoint?: string, keyLocation?: string) {
    return this.integrations.upsert({
      workspaceId,
      type: 'INDEXNOW',
      provider: 'indexnow',
      name: 'IndexNow',
      status: 'CONNECTED',
      config: { endpoint: endpoint ?? 'https://api.indexnow.org/indexnow', keyLocation },
      secrets: { key },
    });
  }

  async submit(workspaceId: string, urls: string[]) {
    if (!urls.length) throw new BadRequestException('At least one URL is required');
    const hosts = new Set(urls.map((value) => new URL(value).host));
    if (hosts.size !== 1) throw new BadRequestException('All IndexNow URLs must use the same host');
    const integration = await this.integrations.get(workspaceId, 'INDEXNOW');
    const secrets = this.integrations.readSecrets(integration.secretsEncrypted) as Record<string, any>;
    const key = String(secrets.key ?? '');
    if (!key) throw new NotFoundException('IndexNow key is unavailable');
    const config = integration.config as Record<string, any>;
    const endpoint = String(config.endpoint ?? 'https://api.indexnow.org/indexnow');
    const host = [...hosts][0];
    const body = {
      host,
      key,
      keyLocation: config.keyLocation ?? `https://${host}/${key}.txt`,
      urlList: urls,
    };
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
    });
    if (![200, 202].includes(response.status)) {
      throw new BadGatewayException(`IndexNow submission failed (${response.status}): ${await response.text()}`);
    }
    await this.integrations.updateStatus(integration.id, 'CONNECTED');
    return { accepted: true, status: response.status, host, count: urls.length };
  }
}
