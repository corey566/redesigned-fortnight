import { Body, Controller, Get, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { CurrentAuth } from "../../common/decorators/current-auth.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import type { AuthContext } from "../../common/auth.types.js";
import { DatabaseService } from "../../database/database.service.js";
import { AuthService } from "./auth.service.js";
import { LoginDto, RegisterDto } from "./auth.dto.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly database: DatabaseService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("register")
  register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.register(dto, req, res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("login")
  login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.login(dto, req, res);
  }

  @Post("logout")
  logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.logout(auth.sessionId, res);
  }

  @Get("me")
  async me(@CurrentAuth() auth: AuthContext) {
    const organization = await this.database.one<{
      id: string;
      name: string;
      slug: string;
    }>(
      `SELECT id, name, slug FROM "Organization" WHERE id = $1`,
      [auth.organizationId],
    );

    if (!organization) {
      throw new UnauthorizedException("Authenticated organization no longer exists.");
    }

    return {
      user: {
        id: auth.userId,
        email: auth.email,
        displayName: auth.displayName,
        isPlatformAdmin: auth.isPlatformAdmin,
      },
      organization,
      role: auth.role,
    };
  }
}
