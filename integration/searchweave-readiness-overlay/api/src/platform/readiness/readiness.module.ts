import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { LicenseModule } from "../license/license.module";
import { CapabilityGuard } from "./capability.guard";
import {
  EnvironmentIntegrationStatusProvider,
  INTEGRATION_STATUS_PROVIDER,
} from "./integration-status.provider";
import { ReadinessController } from "./readiness.controller";
import { ReadinessService } from "./readiness.service";

@Module({
  imports: [ConfigModule, LicenseModule],
  controllers: [ReadinessController],
  providers: [
    ReadinessService,
    EnvironmentIntegrationStatusProvider,
    {
      provide: INTEGRATION_STATUS_PROVIDER,
      useExisting: EnvironmentIntegrationStatusProvider,
    },
    {
      provide: APP_GUARD,
      useClass: CapabilityGuard,
    },
  ],
  exports: [ReadinessService],
})
export class ReadinessModule {}
