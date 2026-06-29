import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { USER_COMMAND_TYPES } from './infrastructure.dto';
import { jsonInput } from '../common/prisma-json';

const ALL_COMMAND_TYPES = [
  ...USER_COMMAND_TYPES,
  'APPLY_SITE_DEPLOYMENT',
  'CREATE_SITE_SNAPSHOT',
  'RESTORE_SITE_SNAPSHOT',
  'STOP_SITE_DEPLOYMENT',
] as const;

type CommandType = (typeof ALL_COMMAND_TYPES)[number];

const payloadSchemas: Record<CommandType, z.ZodTypeAny> = {
  HEALTH_CHECK: z.object({}).passthrough(),
  READ_LOGS: z.object({ directory: z.string().min(1), service: z.string().max(100).optional(), lines: z.coerce.number().int().min(1).max(1000).optional() }),
  DOCKER_COMPOSE_PULL: z.object({ directory: z.string().min(1) }),
  DOCKER_COMPOSE_UP: z.object({ directory: z.string().min(1) }),
  DOCKER_COMPOSE_RESTART: z.object({ directory: z.string().min(1), service: z.string().max(100).optional() }),
  VERIFY_HTTP: z.object({ url: z.string().url() }),
  PROVISION_REVERSE_PROXY: z.object({ networkName: z.string().regex(/^[a-zA-Z0-9_.-]+$/).default('seo_proxy') }),
  APPLY_SITE_DEPLOYMENT: z.object({
    deploymentId: z.string().min(1), directory: z.string().min(1),
    files: z.array(z.object({ path: z.string().min(1), contentBase64: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/), mode: z.number().int().optional() })).min(1).max(500),
    healthUrl: z.string().url().optional(), manifestChecksum: z.string().min(16), publicHealthRequired: z.boolean().optional(),
  }),
  CREATE_SITE_SNAPSHOT: z.object({ deploymentId: z.string().min(1), snapshotId: z.string().min(1), directory: z.string().min(1), snapshotDirectory: z.string().min(1) }),
  RESTORE_SITE_SNAPSHOT: z.object({ deploymentId: z.string().min(1), snapshotId: z.string().min(1), directory: z.string().min(1), snapshotDirectory: z.string().min(1), healthUrl: z.string().url().optional(), publicHealthRequired: z.boolean().optional() }),
  STOP_SITE_DEPLOYMENT: z.object({ deploymentId: z.string().min(1), directory: z.string().min(1) }),
};

@Injectable()
export class InfrastructureService {
  constructor(private readonly prisma: PrismaService, private readonly encryption: EncryptionService) {}

  async createServer(workspaceId: string, input: { name: string; hostname: string; managedRoot?: string }) {
    const rawToken = randomBytes(32).toString('base64url');
    const commandSecret = randomBytes(48).toString('base64url');
    const server = await this.prisma.server.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        hostname: input.hostname.trim().toLowerCase(),
        managedRoot: input.managedRoot?.trim() || '/opt/seo-sites',
        agentTokenHash: this.hash(rawToken),
        commandSecretEncrypted: this.encryption.encrypt(commandSecret),
      },
    });
    return { server: this.clean(server), agentToken: rawToken, commandSecret };
  }

  async list(workspaceId: string) {
    const rows = await this.prisma.server.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' } });
    return rows.map((row: any) => this.clean(row));
  }

  async heartbeat(serverId: string, token: string, input: { metrics?: Record<string, unknown>; capabilities?: Record<string, unknown> }) {
    await this.authenticate(serverId, token);
    const row = await this.prisma.server.update({
      where: { id: serverId },
      data: { status: 'ONLINE', lastSeenAt: new Date(), metrics: jsonInput(input.metrics), capabilities: jsonInput(input.capabilities) },
    });
    return this.clean(row);
  }

  async queueUserCommand(workspaceId: string, serverId: string, type: string, payload: Record<string, unknown>) {
    if (!(USER_COMMAND_TYPES as readonly string[]).includes(type)) throw new BadRequestException('Command is not available through the general server endpoint');
    return this.queueCommand(workspaceId, serverId, type, payload);
  }

  async queueCommand(workspaceId: string, serverId: string, type: string, payload: Record<string, unknown>) {
    if (!(ALL_COMMAND_TYPES as readonly string[]).includes(type)) throw new BadRequestException('Unknown server command');
    const parsed = payloadSchemas[type as CommandType].safeParse(payload ?? {});
    if (!parsed.success) throw new BadRequestException(`Invalid command payload: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`);
    const server = await this.prisma.server.findFirst({ where: { id: serverId, workspaceId } });
    if (!server) throw new NotFoundException('Server not found');
    if (server.status === 'REVOKED') throw new BadRequestException('Server registration has been revoked');
    const issuedAt = new Date();
    const normalizedPayload = parsed.data as Record<string, unknown>;
    const unsigned = JSON.stringify({
      serverId, type, payload: normalizedPayload,
      issuedAt: issuedAt.toISOString(), expiresAt: new Date(issuedAt.getTime() + 15 * 60 * 1000).toISOString(),
    });
    const secret = this.encryption.decrypt(server.commandSecretEncrypted);
    const signature = createHmac('sha256', secret).update(unsigned).digest('hex');
    return this.prisma.agentCommand.create({ data: { serverId, type: type as any, payload: jsonInput({ ...normalizedPayload, _signed: unsigned }), signature } });
  }

  async claim(serverId: string, token: string) {
    await this.authenticate(serverId, token);
    const staleBefore = new Date(Date.now() - 30 * 60 * 1000);
    await this.prisma.agentCommand.updateMany({
      where: { serverId, status: 'CLAIMED', claimedAt: { lt: staleBefore } },
      data: { status: 'FAILED', error: 'Agent command claim expired before completion', finishedAt: new Date() },
    });
    const command = await this.prisma.agentCommand.findFirst({ where: { serverId, status: 'QUEUED' }, orderBy: { createdAt: 'asc' } });
    if (!command) return null;
    return this.prisma.agentCommand.update({ where: { id: command.id }, data: { status: 'CLAIMED', claimedAt: new Date() } });
  }

  async complete(serverId: string, token: string, commandId: string, input: { ok: boolean; result?: unknown; error?: string }) {
    await this.authenticate(serverId, token);
    const command = await this.prisma.agentCommand.findFirst({ where: { id: commandId, serverId } });
    if (!command) throw new NotFoundException('Command not found');
    if (!['CLAIMED', 'QUEUED'].includes(String(command.status))) return command;
    const updated = await this.prisma.agentCommand.update({
      where: { id: commandId },
      data: {
        status: input.ok ? 'SUCCEEDED' : 'FAILED',
        ...(input.result !== undefined ? { result: jsonInput(input.result) } : {}),
        error: input.error?.slice(0, 4000),
        finishedAt: new Date(),
      },
    });
    const payload = command.payload as any;
    const type = String(command.type);

    if (payload?.deploymentId) {
      const successData = type === 'STOP_SITE_DEPLOYMENT'
        ? {
            status: 'CANCELLED' as const,
            error: null,
            ...(input.result !== undefined ? { result: jsonInput(input.result) } : {}),
          }
        : {
            status: 'SUCCEEDED' as const,
            error: null,
            ...(input.result !== undefined ? { result: jsonInput(input.result) } : {}),
            ...(type === 'APPLY_SITE_DEPLOYMENT' ? { activatedAt: new Date() } : {}),
          };
      const failureData = {
        status: 'FAILED' as const,
        error: input.error?.slice(0, 4000) ?? 'Remote command failed',
      };
      await this.prisma.siteDeployment.updateMany({
        where: { id: String(payload.deploymentId), serverId },
        data: input.ok ? successData : failureData,
      });
      const deployment = await this.prisma.siteDeployment.findUnique({ where: { id: String(payload.deploymentId) } });
      if (deployment) {
        const siteStatus = !input.ok ? 'ERROR'
          : type === 'APPLY_SITE_DEPLOYMENT' || type === 'RESTORE_SITE_SNAPSHOT' ? 'ACTIVE'
            : type === 'STOP_SITE_DEPLOYMENT' ? 'ARCHIVED' : undefined;
        if (siteStatus) await this.prisma.site.update({ where: { id: deployment.siteId }, data: { status: siteStatus } });
      }
    }

    if (payload?.snapshotId) {
      const snapshot = await this.prisma.deploymentSnapshot.findUnique({ where: { id: String(payload.snapshotId) } });
      if (snapshot) {
        const metadata = { ...((snapshot.metadata as Record<string, unknown>) ?? {}), commandId, result: input.result ?? null, error: input.error ?? null, completedAt: new Date().toISOString() };
        await this.prisma.deploymentSnapshot.update({
          where: { id: snapshot.id },
          data: { status: input.ok ? (type === 'RESTORE_SITE_SNAPSHOT' ? 'RESTORED' : 'CREATED') : 'FAILED', restoredAt: input.ok && type === 'RESTORE_SITE_SNAPSHOT' ? new Date() : undefined, metadata: jsonInput(metadata) },
        });
      }
    }
    return updated;
  }

  private async authenticate(serverId: string, token: string) {
    if (!token) throw new UnauthorizedException();
    const server = await this.prisma.server.findUnique({ where: { id: serverId } });
    if (!server) throw new UnauthorizedException();
    const actual = Buffer.from(server.agentTokenHash);
    const supplied = Buffer.from(this.hash(token));
    if (actual.length !== supplied.length || !timingSafeEqual(actual, supplied)) throw new UnauthorizedException();
    return server;
  }

  private clean(server: any) { const { agentTokenHash: _a, commandSecretEncrypted: _c, ...safe } = server; return safe; }
  private hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
}
