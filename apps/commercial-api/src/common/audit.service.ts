import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../database/database.service.js";

@Injectable()
export class AuditService {
  constructor(private readonly database: DatabaseService) {}

  async record(input: {
    action: string;
    organizationId?: string;
    actorUserId?: string;
    targetType?: string;
    targetId?: string;
    ipAddress?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.database.query(
      `INSERT INTO "AuditEvent"
        ("organizationId","actorUserId","action","targetType","targetId","ipAddress","metadata")
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [
        input.organizationId ?? null,
        input.actorUserId ?? null,
        input.action,
        input.targetType ?? null,
        input.targetId ?? null,
        input.ipAddress ?? null,
        input.metadata ? JSON.stringify(input.metadata) : null,
      ],
    );
  }
}
