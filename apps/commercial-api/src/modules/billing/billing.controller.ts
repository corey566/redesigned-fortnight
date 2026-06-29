import { BadRequestException, Body, Controller, Get, Headers, Post, Req } from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import type { Request } from "express";
import type { AuthContext } from "../../common/auth.types.js";
import { CurrentAuth } from "../../common/decorators/current-auth.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import { BillingService } from "./billing.service.js";
import { CheckoutDto } from "./billing.dto.js";

@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Roles("OWNER", "BILLING")
  @Get("summary")
  summary(@CurrentAuth() auth: AuthContext) {
    return this.billing.getSummary(auth);
  }

  @Roles("OWNER", "BILLING")
  @Post("checkout")
  createCheckout(@Body() dto: CheckoutDto, @CurrentAuth() auth: AuthContext) {
    return this.billing.createCheckout(dto.plan, auth);
  }

  @Roles("OWNER", "BILLING")
  @Post("portal")
  createPortal(@CurrentAuth() auth: AuthContext) {
    return this.billing.createPortal(auth);
  }

  @Public()
  @Post("webhook")
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature?: string,
  ) {
    if (!request.rawBody) {
      throw new BadRequestException("Stripe raw request body is unavailable.");
    }
    return this.billing.handleWebhook(request.rawBody, signature);
  }
}
