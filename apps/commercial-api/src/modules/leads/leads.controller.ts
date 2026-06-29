import { Body, Controller, Get, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { PlatformAdmin } from "../../common/decorators/platform-admin.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { DatabaseService } from "../../database/database.service.js";
import { CreateLeadDto } from "./leads.dto.js";

@Controller("leads")
export class LeadsController {
  constructor(private readonly database: DatabaseService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  async create(@Body() dto: CreateLeadDto) {
    await this.database.query(
      `INSERT INTO "Lead" (name,email,company,message,source)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        dto.name.trim(),
        dto.email.trim().toLowerCase(),
        dto.company?.trim() ?? null,
        dto.message?.trim() ?? null,
        dto.source?.trim() ?? null,
      ],
    );
    return { accepted: true };
  }

  @PlatformAdmin()
  @Get()
  async list() {
    const result = await this.database.query(
      `SELECT * FROM "Lead" ORDER BY "createdAt" DESC LIMIT 200`,
    );
    return result.rows;
  }
}
