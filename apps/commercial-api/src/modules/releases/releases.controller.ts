import { BadRequestException, Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { CurrentAuth } from "../../common/decorators/current-auth.decorator.js";
import { PlatformAdmin } from "../../common/decorators/platform-admin.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import type { AuthContext } from "../../common/auth.types.js";
import { CreateReleaseDto, type ReleaseChannel } from "./releases.dto.js";
import { ReleasesService } from "./releases.service.js";

function parseChannel(value: string | undefined): ReleaseChannel | undefined {
  const normalized = value?.toUpperCase();
  if (!normalized) return undefined;
  if (!["STABLE", "EARLY", "SECURITY"].includes(normalized)) {
    throw new BadRequestException("Unknown release channel.");
  }
  return normalized as ReleaseChannel;
}

@Controller("releases")
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  @Public()
  @Get("latest/:channel")
  latest(@Param("channel") channel: string) {
    return this.releases.latest(parseChannel(channel) ?? "STABLE");
  }

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Query("channel") channel?: string) {
    return this.releases.list(parseChannel(channel), auth.isPlatformAdmin);
  }

  @PlatformAdmin()
  @Post()
  create(@Body() dto: CreateReleaseDto, @CurrentAuth() auth: AuthContext) {
    return this.releases.create(dto, auth);
  }

  @PlatformAdmin()
  @Post(":id/publish")
  publish(@Param("id") id: string, @CurrentAuth() auth: AuthContext) {
    return this.releases.publish(id, auth);
  }
}
