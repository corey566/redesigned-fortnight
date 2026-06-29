import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import argon2 from "argon2";
import type { PoolClient, QueryResultRow } from "pg";
import type { Request, Response } from "express";
import { DatabaseService } from "../../database/database.service.js";
import { AuditService } from "../../common/audit.service.js";
import { randomToken, sha256 } from "../../common/crypto.js";
import type { MembershipRole } from "../../common/auth.types.js";
import type { LoginDto, RegisterDto } from "./auth.dto.js";

const COOKIE_NAME = "sw_session";

interface UserRow extends QueryResultRow {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  isPlatformAdmin: boolean;
  status: string;
}

interface MembershipRow extends QueryResultRow {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: MembershipRole;
}

function cookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    domain: process.env.COOKIE_DOMAIN || undefined,
    maxAge: Number(process.env.SESSION_TTL_HOURS ?? "12") * 60 * 60 * 1000,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  private async hashPassword(password: string): Promise<string> {
    return argon2.hash(`${password}${process.env.PASSWORD_PEPPER ?? ""}`, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 3,
      parallelism: 1,
    });
  }

  private verifyPassword(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, `${password}${process.env.PASSWORD_PEPPER ?? ""}`);
  }

  async register(dto: RegisterDto, request: Request, response: Response) {
    if ((process.env.REGISTRATION_ENABLED ?? "false").toLowerCase() !== "true") {
      throw new UnauthorizedException("Self-service registration is disabled.");
    }

    const email = dto.email.trim().toLowerCase();
    const passwordHash = await this.hashPassword(dto.password);

    let result:
      | {
          user: UserRow;
          organization: { id: string; name: string; slug: string };
        }
      | undefined;

    try {
      result = await this.database.transaction(async (client) => {
        const organization = await this.database.one<{
          id: string;
          name: string;
          slug: string;
        }>(
          `INSERT INTO "Organization" (name, slug, "updatedAt")
           VALUES ($1, $2, CURRENT_TIMESTAMP)
           RETURNING id, name, slug`,
          [dto.organizationName.trim(), dto.organizationSlug],
          client,
        );

        const user = await this.database.one<UserRow>(
          `INSERT INTO "User"
             (email, "passwordHash", "displayName", "updatedAt")
           VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
           RETURNING id, email, "passwordHash", "displayName", "isPlatformAdmin", status`,
          [email, passwordHash, dto.displayName.trim()],
          client,
        );

        if (!organization || !user) throw new Error("Registration insert did not return a record.");

        await this.database.query(
          `INSERT INTO "Membership"
             ("userId","organizationId",role,"updatedAt")
           VALUES ($1,$2,'OWNER',CURRENT_TIMESTAMP)`,
          [user.id, organization.id],
          client,
        );

        return { user, organization };
      }, "SERIALIZABLE");
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        throw new ConflictException("The email or organization slug is already in use.");
      }
      throw error;
    }

    await this.createSession(result.user.id, result.organization.id, request, response);
    await this.audit.record({
      action: "auth.register",
      organizationId: result.organization.id,
      actorUserId: result.user.id,
      ipAddress: request.ip,
    });

    return this.mePayload(result.user, result.organization, "OWNER");
  }

  async login(dto: LoginDto, request: Request, response: Response) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.database.one<UserRow>(
      `SELECT id, email, "passwordHash", "displayName", "isPlatformAdmin", status
       FROM "User" WHERE email = $1 LIMIT 1`,
      [email],
    );

    if (!user || !(await this.verifyPassword(user.passwordHash, dto.password))) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      throw new UnauthorizedException("Invalid email or password.");
    }
    if (user.status !== "ACTIVE") {
      throw new UnauthorizedException("This account is not active.");
    }

    const membership = await this.database.one<MembershipRow>(
      `SELECT
         m."organizationId",
         o.name AS "organizationName",
         o.slug AS "organizationSlug",
         m.role
       FROM "Membership" m
       JOIN "Organization" o ON o.id = m."organizationId"
       WHERE m."userId" = $1
         AND ($2::text IS NULL OR m."organizationId" = $2)
       ORDER BY m."createdAt" ASC
       LIMIT 1`,
      [user.id, dto.organizationId ?? null],
    );
    if (!membership) {
      throw new UnauthorizedException("No accessible organization was found.");
    }

    await this.createSession(user.id, membership.organizationId, request, response);
    await this.database.query(
      `UPDATE "User" SET "lastLoginAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [user.id],
    );
    await this.audit.record({
      action: "auth.login",
      organizationId: membership.organizationId,
      actorUserId: user.id,
      ipAddress: request.ip,
    });

    return this.mePayload(
      user,
      {
        id: membership.organizationId,
        name: membership.organizationName,
        slug: membership.organizationSlug,
      },
      membership.role,
    );
  }

  async logout(sessionId: string, response: Response): Promise<{ ok: true }> {
    await this.database.query(`DELETE FROM "Session" WHERE id = $1`, [sessionId]);
    response.clearCookie(COOKIE_NAME, cookieOptions());
    return { ok: true };
  }

  private async createSession(
    userId: string,
    organizationId: string,
    request: Request,
    response: Response,
  ): Promise<void> {
    const rawToken = randomToken(48);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? "12");

    await this.database.query(
      `INSERT INTO "Session"
         ("tokenHash","userId","organizationId","expiresAt","ipAddress","userAgent")
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        sha256(rawToken),
        userId,
        organizationId,
        new Date(Date.now() + ttlHours * 60 * 60 * 1000),
        request.ip,
        request.headers["user-agent"] ?? null,
      ],
    );
    response.cookie(COOKIE_NAME, rawToken, cookieOptions());
  }

  private mePayload(
    user: Pick<UserRow, "id" | "email" | "displayName" | "isPlatformAdmin">,
    organization: { id: string; name: string; slug: string },
    role: MembershipRole,
  ) {
    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        isPlatformAdmin: user.isPlatformAdmin,
      },
      organization,
      role,
    };
  }
}
