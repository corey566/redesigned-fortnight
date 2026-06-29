import { Controller, Get } from "@nestjs/common";
import { PlatformAdmin } from "../../common/decorators/platform-admin.decorator.js";
import { DatabaseService } from "../../database/database.service.js";

@PlatformAdmin()
@Controller("organizations")
export class OrganizationsController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async list() {
    const result = await this.database.query(
      `SELECT
         o.id,o.name,o.slug,o."stripeCustomerId",o."stripeSubscriptionId",
         o."subscriptionStatus",o."subscriptionPlan",o."subscriptionCurrentPeriodEnd",
         o."createdAt",o."updatedAt",
         COUNT(DISTINCT m.id)::int AS "memberCount",
         COUNT(DISTINCT l.id)::int AS "licenseCount",
         COUNT(DISTINCT CASE WHEN a.status = 'ACTIVE' THEN a.id END)::int AS "activeInstallationCount"
       FROM "Organization" o
       LEFT JOIN "Membership" m ON m."organizationId" = o.id
       LEFT JOIN "License" l ON l."organizationId" = o.id
       LEFT JOIN "LicenseActivation" a ON a."licenseId" = l.id
       GROUP BY o.id
       ORDER BY o."createdAt" DESC
       LIMIT 1000`,
    );
    return result.rows;
  }
}
