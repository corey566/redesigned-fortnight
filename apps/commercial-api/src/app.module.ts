import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { CommonModule } from "./common/common.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { LeadsModule } from "./modules/leads/leads.module.js";
import { LicensesModule } from "./modules/licenses/licenses.module.js";
import { ReleasesModule } from "./modules/releases/releases.module.js";
import { BillingModule } from "./modules/billing/billing.module.js";
import { SupportModule } from "./modules/support/support.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { OrganizationsModule } from "./modules/organizations/organizations.module.js";
import { SessionGuard } from "./common/guards/session.guard.js";
import { RolesGuard } from "./common/guards/roles.guard.js";
import { OriginGuard } from "./common/guards/origin.guard.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    CommonModule,
    AuthModule,
    LeadsModule,
    LicensesModule,
    ReleasesModule,
    BillingModule,
    SupportModule,
    HealthModule,
    OrganizationsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
