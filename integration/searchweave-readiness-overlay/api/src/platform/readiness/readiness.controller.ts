import {
  Body,
  Controller,
  Get,
  HttpException,
  Param,
  Post,
} from "@nestjs/common";
import { ReadinessService } from "./readiness.service";
import { CapabilityKey } from "./readiness.types";

@Controller("system/readiness")
export class ReadinessController {
  constructor(private readonly readiness: ReadinessService) {}

  @Get()
  getSystemReadiness() {
    return this.readiness.getSystemReadiness();
  }

  @Get("capabilities/:key")
  getCapability(@Param("key") key: CapabilityKey) {
    return this.readiness.getCapability(key);
  }

  @Post("preflight")
  async preflight(
    @Body() body: { capabilities?: CapabilityKey[] },
  ) {
    const capabilities = body.capabilities ?? [];
    const results = await this.readiness.preflight(capabilities);
    const blocked = results.filter((result) => !result.ready);

    if (blocked.length > 0) {
      throw new HttpException(
        {
          statusCode: 428,
          code: "CAPABILITY_NOT_READY",
          message: "Configuration is required before this action can run.",
          capabilities: blocked,
        },
        428,
      );
    }

    return {
      ready: true,
      capabilities: results,
    };
  }
}
