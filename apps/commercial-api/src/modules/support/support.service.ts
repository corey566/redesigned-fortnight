import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import { AuditService } from "../../common/audit.service.js";
import type { AuthContext } from "../../common/auth.types.js";
import type {
  AddTicketMessageDto,
  CreateTicketDto,
  UpdateTicketDto,
} from "./support.dto.js";

interface TicketRow {
  id: string;
  organizationId: string;
  subject: string;
  status: string;
  priority: string;
  createdById: string;
  assignedTo: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateTicketDto, auth: AuthContext) {
    const result = await this.database.transaction(async (client) => {
      const ticket = await this.database.one<TicketRow>(
        `INSERT INTO "SupportTicket"
          ("organizationId",subject,status,priority,"createdById","updatedAt")
         VALUES ($1,$2,'OPEN',$3,$4,CURRENT_TIMESTAMP)
         RETURNING *`,
        [
          auth.organizationId,
          dto.subject.trim(),
          dto.priority ?? "NORMAL",
          auth.userId,
        ],
        client,
      );
      if (!ticket) throw new Error("Ticket insert failed.");

      const message = await this.database.one<{
        id: string;
        ticketId: string;
        authorId: string;
        body: string;
        internal: boolean;
        createdAt: Date;
      }>(
        `INSERT INTO "TicketMessage" ("ticketId","authorId",body)
         VALUES ($1,$2,$3)
         RETURNING id,"ticketId","authorId",body,internal,"createdAt"`,
        [ticket.id, auth.userId, dto.message.trim()],
        client,
      );
      if (!message) throw new Error("Ticket message insert failed.");
      return { ticket, message };
    });

    await this.audit.record({
      action: "support.ticket.create",
      organizationId: auth.organizationId,
      actorUserId: auth.userId,
      targetType: "SupportTicket",
      targetId: result.ticket.id,
    });

    return {
      ...result.ticket,
      messages: [result.message],
    };
  }

  async list(auth: AuthContext) {
    const result = await this.database.query<TicketRow & { messages: unknown[] }>(
      `SELECT
         t.*,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'id', m.id,
               'ticketId', m."ticketId",
               'authorId', m."authorId",
               'body', m.body,
               'internal', m.internal,
               'createdAt', m."createdAt"
             )
             ORDER BY m."createdAt"
           ) FILTER (
             WHERE m.id IS NOT NULL
               AND ($2::boolean = true OR m.internal = false)
           ),
           '[]'::jsonb
         ) AS messages
       FROM "SupportTicket" t
       LEFT JOIN "TicketMessage" m ON m."ticketId" = t.id
       WHERE ($2::boolean = true OR t."organizationId" = $1)
       GROUP BY t.id
       ORDER BY t."updatedAt" DESC
       LIMIT 200`,
      [auth.organizationId, auth.isPlatformAdmin],
    );
    return result.rows;
  }

  async addMessage(
    ticketId: string,
    dto: AddTicketMessageDto,
    auth: AuthContext,
  ) {
    const ticket = await this.database.one<TicketRow>(
      `SELECT * FROM "SupportTicket" WHERE id = $1`,
      [ticketId],
    );
    if (!ticket) throw new NotFoundException("Ticket not found.");
    if (!auth.isPlatformAdmin && ticket.organizationId !== auth.organizationId) {
      throw new ForbiddenException();
    }

    const message = await this.database.one(
      `INSERT INTO "TicketMessage" ("ticketId","authorId",body)
       VALUES ($1,$2,$3)
       RETURNING *`,
      [ticketId, auth.userId, dto.body.trim()],
    );

    await this.database.query(
      `UPDATE "SupportTicket"
       SET "updatedAt" = CURRENT_TIMESTAMP, status = $2
       WHERE id = $1`,
      [ticketId, auth.isPlatformAdmin ? "PENDING" : "OPEN"],
    );
    return message;
  }

  async update(ticketId: string, dto: UpdateTicketDto, auth: AuthContext) {
    const ticket = await this.database.one<TicketRow>(
      `SELECT * FROM "SupportTicket" WHERE id = $1`,
      [ticketId],
    );
    if (!ticket) throw new NotFoundException("Ticket not found.");
    if (!auth.isPlatformAdmin && ticket.organizationId !== auth.organizationId) {
      throw new ForbiddenException();
    }
    if (!auth.isPlatformAdmin && (dto.assignedTo !== undefined || dto.priority !== undefined)) {
      throw new ForbiddenException(
        "Only platform support can change assignment or priority.",
      );
    }

    const updated = await this.database.one<TicketRow>(
      `UPDATE "SupportTicket"
       SET status = COALESCE($2::"TicketStatus", status),
           priority = COALESCE($3::"TicketPriority", priority),
           "assignedTo" = CASE WHEN $4::boolean THEN $5 ELSE "assignedTo" END,
           "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [
        ticketId,
        dto.status ?? null,
        dto.priority ?? null,
        dto.assignedTo !== undefined,
        dto.assignedTo ?? null,
      ],
    );
    return updated;
  }
}
