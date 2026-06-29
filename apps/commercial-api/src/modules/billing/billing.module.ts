import { Module } from "@nestjs/common";
import { LicensesModule } from "../licenses/licenses.module.js";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";

@Module({
  imports: [LicensesModule],
  controllers: [BillingController],
  providers: [BillingService],
})
export class BillingModule {}
