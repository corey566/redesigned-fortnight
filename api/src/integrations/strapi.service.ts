import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { ConnectStrapiDto } from './strapi.dto';
import { jsonInput } from '../common/prisma-json';

@Injectable()
export class StrapiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async connect(workspaceId: string, siteId: string, dto: ConnectStrapiDto) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');
    const connection = await this.prisma.cmsConnection.upsert({
      where: { siteId },
      update: {
        baseUrl: dto.baseUrl.replace(/\/$/, ''),
        contentTypeUid: dto.contentTypeUid ?? 'blogs',
        version: dto.version ?? '5',
        apiTokenEncrypted: this.encryption.encrypt(dto.apiToken),
        fieldMapping: jsonInput(dto.fieldMapping),
        settings: jsonInput({ publishEndpoint: dto.publishEndpoint, supportsDraftPublish: dto.supportsDraftPublish ?? false }),
        status: 'CONNECTING',
      },
      create: {
        siteId,
        baseUrl: dto.baseUrl.replace(/\/$/, ''),
        contentTypeUid: dto.contentTypeUid ?? 'blogs',
        version: dto.version ?? '5',
        apiTokenEncrypted: this.encryption.encrypt(dto.apiToken),
        fieldMapping: jsonInput(dto.fieldMapping),
        settings: jsonInput({ publishEndpoint: dto.publishEndpoint, supportsDraftPublish: dto.supportsDraftPublish ?? false }),
        status: 'CONNECTING',
      },
    });
    await this.test(siteId);
    return this.safeConnection(connection);
  }

  async test(siteId: string) {
    const connection = await this.connection(siteId);
    try {
      const response = await fetch(
        `${connection.baseUrl}/api/${connection.contentTypeUid}?pagination[pageSize]=1&populate=*`,
        { headers: this.headers(connection.apiTokenEncrypted) },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      await this.prisma.cmsConnection.update({
        where: { siteId },
        data: { status: 'CONNECTED', lastCheckedAt: new Date(), lastError: null },
      });
      return { ok: true, status: response.status };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.cmsConnection.update({
        where: { siteId },
        data: { status: 'ERROR', lastCheckedAt: new Date(), lastError: message },
      });
      throw new BadGatewayException(message);
    }
  }

  async syncSiteContent(siteId: string) {
    const connection = await this.prisma.cmsConnection.findUnique({ where: { siteId }, include: { site: true } });
    if (!connection) throw new NotFoundException('Strapi connection not found');
    const mapping = connection.fieldMapping as Record<string, string>;
    let page = 1;
    let total = 0;
    while (true) {
      const url = `${connection.baseUrl}/api/${connection.contentTypeUid}?pagination[page]=${page}&pagination[pageSize]=100&populate=*`;
      const response = await fetch(url, { headers: this.headers(connection.apiTokenEncrypted) });
      if (!response.ok) throw new BadGatewayException(`Strapi sync failed: ${response.status} ${await response.text()}`);
      const json = await response.json() as {
        data?: Array<Record<string, any>>;
        meta?: { pagination?: { pageCount?: number } };
      };
      const rows = json.data ?? [];
      for (const row of rows) {
        const slug = String(this.read(row, mapping.slug ?? 'slug') ?? row.documentId ?? row.id);
        await this.prisma.contentItem.upsert({
          where: { siteId_slug: { siteId, slug } },
          update: this.mapRow(row, mapping),
          create: { siteId, slug, ...this.mapRow(row, mapping) },
        });
        total++;
      }
      if (page >= (json.meta?.pagination?.pageCount ?? 1)) break;
      page++;
    }
    await this.prisma.cmsConnection.update({
      where: { siteId },
      data: { status: 'CONNECTED', lastCheckedAt: new Date(), lastError: null },
    });
    return { synced: total };
  }

  async createEntry(siteId: string, patch: Record<string, unknown>, publish = false) {
    const connection = await this.connection(siteId);
    const data = this.toStrapiData(connection.fieldMapping as Record<string, string>, patch);
    const response = await fetch(`${connection.baseUrl}/api/${connection.contentTypeUid}`, {
      method: 'POST',
      headers: { ...this.headers(connection.apiTokenEncrypted), 'content-type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    const result = await this.response(response, 'Strapi create failed');
    if (publish) {
      const documentId = result?.data?.documentId ?? result?.documentId;
      if (!documentId) throw new BadGatewayException('Strapi created the entry but did not return a documentId');
      return this.publishDocument(siteId, String(documentId), patch);
    }
    return result;
  }

  async updateEntry(siteId: string, contentId: string, patch: Record<string, unknown>) {
    const [connection, item] = await Promise.all([
      this.connection(siteId),
      this.prisma.contentItem.findUnique({ where: { id: contentId } }),
    ]);
    if (!item || item.siteId !== siteId) throw new NotFoundException('Content item not found');
    const id = item.documentId ?? item.externalId;
    if (!id) throw new BadGatewayException('Content item has no Strapi document ID');
    const data = this.toStrapiData(connection.fieldMapping as Record<string, string>, patch);
    const response = await fetch(`${connection.baseUrl}/api/${connection.contentTypeUid}/${id}`, {
      method: 'PUT',
      headers: { ...this.headers(connection.apiTokenEncrypted), 'content-type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    return this.response(response, 'Strapi update failed');
  }

  async publishContentItem(siteId: string, contentId: string, patch?: Record<string, unknown>) {
    const item = await this.prisma.contentItem.findUnique({ where: { id: contentId } });
    if (!item || item.siteId !== siteId) throw new NotFoundException('Content item not found');
    const documentId = item.documentId ?? item.externalId;
    if (!documentId) throw new BadGatewayException('Content item has no Strapi document ID');
    const result = await this.publishDocument(siteId, String(documentId), patch);
    await this.prisma.contentItem.update({ where: { id: item.id }, data: { status: 'PUBLISHED', lastSyncedAt: new Date() } });
    return result;
  }

  async publishDocument(siteId: string, documentId: string, patch?: Record<string, unknown>) {
    const connection = await this.connection(siteId);
    const settings = (connection.settings ?? {}) as Record<string, any>;
    if (settings.publishEndpoint) {
      const endpoint = String(settings.publishEndpoint)
        .replace('{documentId}', encodeURIComponent(documentId))
        .replace('{contentTypeUid}', encodeURIComponent(connection.contentTypeUid));
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { ...this.headers(connection.apiTokenEncrypted), 'content-type': 'application/json' },
        body: JSON.stringify({ documentId, data: patch ?? {} }),
      });
      return this.response(response, 'Strapi custom publish endpoint failed');
    }
    if (!settings.supportsDraftPublish) {
      throw new BadRequestException(
        'This Strapi connection has no publishing endpoint. Configure a custom publish endpoint or enable a connector plugin that exposes publishing.',
      );
    }
    const data = this.toStrapiData(connection.fieldMapping as Record<string, string>, patch ?? {});
    const response = await fetch(
      `${connection.baseUrl}/api/${connection.contentTypeUid}/${documentId}?status=published`,
      {
        method: 'PUT',
        headers: { ...this.headers(connection.apiTokenEncrypted), 'content-type': 'application/json' },
        body: JSON.stringify({ data }),
      },
    );
    return this.response(response, 'Strapi publish failed');
  }

  async uploadMedia(
    workspaceId: string,
    siteId: string,
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
    metadata: { alternativeText?: string; caption?: string; contentItemId?: string },
  ) {
    const connection = await this.prisma.cmsConnection.findUnique({ where: { siteId }, include: { site: true } });
    if (!connection || connection.site.workspaceId !== workspaceId) throw new NotFoundException('Strapi connection not found');
    if (!file?.buffer?.length) throw new BadRequestException('An uploaded file is required');
    const form = new FormData();
    form.append('files', new Blob([file.buffer.buffer.slice(file.buffer.byteOffset, file.buffer.byteOffset + file.buffer.byteLength) as ArrayBuffer], { type: file.mimetype }), file.originalname);
    form.append('fileInfo', JSON.stringify({
      name: file.originalname,
      alternativeText: metadata.alternativeText,
      caption: metadata.caption,
    }));
    const response = await fetch(`${connection.baseUrl}/api/upload`, {
      method: 'POST',
      headers: this.headers(connection.apiTokenEncrypted),
      body: form,
    });
    const result = await this.response(response, 'Strapi media upload failed') as any[];
    const uploaded = Array.isArray(result) ? result[0] : result;
    if (!uploaded) throw new BadGatewayException('Strapi returned no uploaded media record');
    const url = String(uploaded.url ?? '');
    const absoluteUrl = url.startsWith('http') ? url : `${connection.baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
    return this.prisma.mediaAsset.create({
      data: {
        workspaceId,
        siteId,
        contentItemId: metadata.contentItemId,
        provider: 'strapi',
        externalId: String(uploaded.documentId ?? uploaded.id ?? ''),
        name: String(uploaded.name ?? file.originalname),
        url: absoluteUrl,
        mimeType: String(uploaded.mime ?? file.mimetype),
        sizeBytes: uploaded.size ? Math.round(Number(uploaded.size) * 1024) : file.size,
        width: uploaded.width ? Number(uploaded.width) : null,
        height: uploaded.height ? Number(uploaded.height) : null,
        alternativeText: metadata.alternativeText,
        caption: metadata.caption,
        provenance: jsonInput({ source: 'user_upload', strapi: uploaded }),
      },
    });
  }

  private async connection(siteId: string) {
    const connection = await this.prisma.cmsConnection.findUnique({ where: { siteId } });
    if (!connection) throw new NotFoundException('Strapi connection not found');
    return connection;
  }

  private mapRow(row: Record<string, any>, mapping: Record<string, string>) {
    const body = this.read(row, mapping.body ?? 'body');
    return {
      externalId: String(row.id ?? ''),
      documentId: row.documentId ? String(row.documentId) : null,
      title: String(this.read(row, mapping.title ?? 'title') ?? 'Untitled'),
      summary: this.text(this.read(row, mapping.summary ?? 'summary')),
      bodyText: this.text(body),
      bodyJson: jsonInput(body),
      seo: jsonInput({
        metaTitle: this.read(row, mapping.metaTitle ?? 'metaTitle'),
        metaDescription: this.read(row, mapping.metaDescription ?? 'metaDescription'),
        metaKeywords: this.read(row, mapping.metaKeywords ?? 'metaKeywords'),
        canonical: this.read(row, mapping.canonical ?? 'canonical'),
      }),
      media: jsonInput(this.read(row, mapping.media ?? 'media') ?? []),
      status: row.publishedAt ? 'PUBLISHED' as const : 'DRAFT' as const,
      lastSyncedAt: new Date(),
    };
  }

  private toStrapiData(mapping: Record<string, string>, patch: Record<string, unknown>) {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(patch)) {
      const path = mapping[key];
      if (path) this.write(data, path, value);
    }
    return data;
  }

  private read(row: Record<string, any>, path: string): unknown {
    return path.split('.').reduce((value: any, key) => value?.[key], row);
  }

  private write(target: Record<string, any>, path: string, value: unknown) {
    const parts = path.split('.');
    let cursor = target;
    for (let index = 0; index < parts.length - 1; index++) {
      const part = parts[index];
      if (!cursor[part] || typeof cursor[part] !== 'object') cursor[part] = {};
      cursor = cursor[part];
    }
    cursor[parts[parts.length - 1]] = value;
  }

  private text(value: unknown): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  }

  private headers(tokenEncrypted: string) {
    return { Authorization: `Bearer ${this.encryption.decrypt(tokenEncrypted)}`, Accept: 'application/json' };
  }

  private async response(response: Response, label: string) {
    const text = await response.text();
    let body: any = text;
    try { body = text ? JSON.parse(text) : {}; } catch { /* keep text */ }
    if (!response.ok) throw new BadGatewayException(`${label}: ${response.status} ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    return body;
  }

  private safeConnection<T extends Record<string, any>>(connection: T) {
    const { apiTokenEncrypted: _token, ...safe } = connection;
    return safe;
  }
}
