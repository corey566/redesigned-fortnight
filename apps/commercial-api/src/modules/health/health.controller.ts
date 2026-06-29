import { Controller, Get } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator.js";
import { DatabaseService } from "../../database/database.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Public()
  @Get("live")
  live() {
    return {
      status: "ok",
      service: "searchweave-commercial-api",
      version: process.env.APP_VERSION ?? "5.0.0",
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get("ready")
  async ready() {
    await this.database.query("SELECT 1");
    return {
      status: "ready",
      database: "ok",
      timestamp: new Date().toISOString(),
    };
  }
}
