import { Injectable, NotFoundException } from '@nestjs/common';
import { IntegrationStatus, IntegrationType } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../database/prisma.service';
import { jsonInput } from '../common/prisma-json';

export type IntegrationSecretBag = Record<string, unknown>;

@Injectable()
export class IntegrationStoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  list(workspaceId: string) {
    return this.prisma.integration
      .findMany({ where: { workspaceId }, orderBy: [{ type: 'asc' }, { name: 'asc' }] })
      .then((rows: any[]) => rows.map((row) => this.sanitize(row)));
  }

  async get(workspaceId: string, type: IntegrationType, name?: string) {
    const row = await this.prisma.integration.findFirst({
      where: { workspaceId, type, ...(name ? { name } : {}) },
      orderBy: { updatedAt: 'desc' },
    });
    if (!row) throw new NotFoundException(`${type} integration not found`);
    return row;
  }

  async upsert(input: {
    workspaceId: string;
    type: IntegrationType;
    provider: string;
    name: string;
    status?: IntegrationStatus;
    config?: Record<string, unknown>;
    secrets?: IntegrationSecretBag;
    lastError?: string | null;
  }) {
    const existing = await this.prisma.integration.findUnique({
      where: {
        workspaceId_type_name: {
          workspaceId: input.workspaceId,
          type: input.type,
          name: input.name,
        },
      },
    });
    const previousSecrets = existing ? this.readSecrets(existing.secretsEncrypted) : {};
    const mergedSecrets = { ...previousSecrets, ...(input.secrets ?? {}) };
    const data = {
      provider: input.provider,
      status: input.status ?? 'CONNECTED',
      config: jsonInput(input.config ?? existing?.config),
      secretsEncrypted: Object.keys(mergedSecrets).length
        ? this.encryption.encrypt(JSON.stringify(mergedSecrets))
        : existing?.secretsEncrypted,
      lastError: input.lastError ?? null,
    } as const;
    const row = await this.prisma.integration.upsert({
      where: {
        workspaceId_type_name: {
          workspaceId: input.workspaceId,
          type: input.type,
          name: input.name,
        },
      },
      update: data,
      create: {
        workspaceId: input.workspaceId,
        type: input.type,
        name: input.name,
        ...data,
      },
    });
    return this.sanitize(row);
  }

  async updateStatus(id: string, status: IntegrationStatus, lastError: string | null = null) {
    return this.prisma.integration.update({
      where: { id },
      data: { status, lastError, ...(status === 'CONNECTED' ? { lastSyncAt: new Date() } : {}) },
    });
  }

  readSecrets(encrypted?: string | null): IntegrationSecretBag {
    if (!encrypted) return {};
    try {
      return JSON.parse(this.encryption.decrypt(encrypted)) as IntegrationSecretBag;
    } catch {
      return {};
    }
  }

  sanitize<T extends Record<string, any>>(row: T) {
    const secrets = this.readSecrets(row.secretsEncrypted);
    const { secretsEncrypted: _secret, ...safe } = row;
    return { ...safe, hasSecrets: Object.keys(secrets).length > 0 };
  }
}
