import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { Throttle } from "@nestjs/throttler";
import { CurrentAuth } from "../../common/decorators/current-auth.decorator.js";
import { PlatformAdmin } from "../../common/decorators/platform-admin.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthContext } from "../../common/auth.types.js";
import {
  ActivateLicenseDto,
  CreateLicenseDto,
  RefreshActivationDto,
} from "./licenses.dto.js";
import { LicensesService } from "./licenses.service.js";

@Controller("licenses")
export class LicensesController {
  constructor(private readonly licenses: LicensesService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return auth.isPlatformAdmin
      ? this.licenses.listAll()
      : this.licenses.listForOrganization(
          auth.organizationId,
          ["OWNER", "ADMIN", "BILLING"].includes(auth.role),
        );
  }

  @PlatformAdmin()
  @Post()
  create(@Body() dto: CreateLicenseDto, @CurrentAuth() auth: AuthContext) {
    return this.licenses.create(dto, auth);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post("activate")
  activate(@Body() dto: ActivateLicenseDto, @Req() req: Request) {
    return this.licenses.activate(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post("refresh")
  refresh(@Body() dto: RefreshActivationDto, @Req() req: Request) {
    return this.licenses.refresh(dto, req.ip);
  }

  @Roles("OWNER", "ADMIN")
  @Post("activations/:activationId/deactivate")
  deactivate(
    @Param("activationId") activationId: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.licenses.deactivate(activationId, auth);
  }
}
