import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DatabaseService } from "../../database/database.service.js";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import { sha256 } from "../crypto.js";
import type { MembershipRole } from "../auth.types.js";

interface SessionRow {
  sessionId: string;
  userId: string;
  organizationId: string;
  expiresAt: Date;
  lastSeenAt: Date;
  email: string;
  displayName: string;
  status: string;
  isPlatformAdmin: boolean;
  role: MembershipRole;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly database: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const token = request.cookies?.sw_session as string | undefined;
    if (!token) throw new UnauthorizedException("Authentication required.");

    const session = await this.database.one<SessionRow>(
      `SELECT
         s.id AS "sessionId", s."userId", s."organizationId", s."expiresAt", s."lastSeenAt",
         u.email, u."displayName", u.status, u."isPlatformAdmin", m.role
       FROM "Session" s
       JOIN "User" u ON u.id = s."userId"
       JOIN "Membership" m ON m."userId" = s."userId"
         AND m."organizationId" = s."organizationId"
       WHERE s."tokenHash" = $1
       LIMIT 1`,
      [sha256(token)],
    );

    if (!session || new Date(session.expiresAt) <= new Date() || session.status !== "ACTIVE") {
      throw new UnauthorizedException("Session is invalid or expired.");
    }

    request.auth = {
      userId: session.userId,
      organizationId: session.organizationId,
      email: session.email,
      displayName: session.displayName,
      role: session.role,
      isPlatformAdmin: session.isPlatformAdmin,
      sessionId: session.sessionId,
    };

    if (Date.now() - new Date(session.lastSeenAt).getTime() > 5 * 60_000) {
      void this.database.query(
        `UPDATE "Session" SET "lastSeenAt" = CURRENT_TIMESTAMP WHERE id = $1`,
        [session.sessionId],
      );
    }
    return true;
  }
}
