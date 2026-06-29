import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { jsonInput } from '../common/prisma-json';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}
  record(input: { workspaceId?: string; userId?: string; action: string; entityType?: string; entityId?: string; metadata?: Record<string, unknown>; ipAddress?: string }) {
    return this.prisma.auditLog.create({ data: { ...input, metadata: jsonInput(input.metadata) } });
  }
}
