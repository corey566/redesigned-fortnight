import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import Stripe from "stripe";
import { DatabaseService } from "../../database/database.service.js";
import type { AuthContext } from "../../common/auth.types.js";
import { LicensesService } from "../licenses/licenses.service.js";
import { isCommercialPlan, type CommercialPlan } from "../licenses/plans.js";

interface OrganizationRow {
  id: string;
  name: string;
  stripeCustomerId: string | null;
}

interface StripeEventRow {
  id: string;
  status: string;
}

@Injectable()
export class BillingService {
  private readonly stripe: Stripe | null;
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly licenses: LicensesService,
  ) {
    this.stripe = process.env.STRIPE_SECRET_KEY
      ? new Stripe(process.env.STRIPE_SECRET_KEY)
      : null;
  }

  private client(): Stripe {
    if (!this.stripe) throw new BadRequestException("Stripe is not configured.");
    return this.stripe;
  }

  private async organization(organizationId: string): Promise<OrganizationRow> {
    const organization = await this.database.one<OrganizationRow>(
      `SELECT id,name,"stripeCustomerId" FROM "Organization" WHERE id = $1`,
      [organizationId],
    );
    if (!organization) throw new BadRequestException("Organization not found.");
    return organization;
  }

  async getSummary(auth: AuthContext) {
    const organization = await this.database.one<{
      stripeCustomerId: string | null;
      stripeSubscriptionId: string | null;
      subscriptionStatus: string | null;
      subscriptionPlan: string | null;
      subscriptionCurrentPeriodEnd: Date | null;
    }>(
      `SELECT "stripeCustomerId","stripeSubscriptionId","subscriptionStatus",
              "subscriptionPlan","subscriptionCurrentPeriodEnd"
       FROM "Organization" WHERE id = $1`,
      [auth.organizationId],
    );
    if (!organization) throw new BadRequestException("Organization not found.");
    return {
      configured: Boolean(this.stripe),
      customerId: organization.stripeCustomerId,
      subscriptionId: organization.stripeSubscriptionId,
      status: organization.subscriptionStatus,
      plan: organization.subscriptionPlan,
      currentPeriodEnd: organization.subscriptionCurrentPeriodEnd,
    };
  }

  async createCheckout(plan: CommercialPlan, auth: AuthContext) {
    const stripe = this.client();
    const organization = await this.organization(auth.organizationId);
    const priceMap: Record<CommercialPlan, string | undefined> = {
      professional: process.env.STRIPE_PRICE_PROFESSIONAL,
      agency: process.env.STRIPE_PRICE_AGENCY,
      enterprise: process.env.STRIPE_PRICE_ENTERPRISE,
    };
    const price = priceMap[plan];
    if (!price) throw new BadRequestException(`Stripe price for ${plan} is not configured.`);

    let customerId = organization.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        name: organization.name,
        email: auth.email,
        metadata: { organizationId: organization.id },
      }, { idempotencyKey: `customer:${organization.id}` });
      customerId = customer.id;
      await this.database.query(
        `UPDATE "Organization"
         SET "stripeCustomerId" = $2, "updatedAt" = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [organization.id, customerId],
      );
    }

    const webUrl = process.env.COMMERCIAL_WEB_URL ?? "http://localhost:4100";
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${webUrl}/portal/billing?checkout=success`,
      cancel_url: `${webUrl}/pricing?checkout=cancelled`,
      client_reference_id: organization.id,
      metadata: { organizationId: organization.id, plan },
      subscription_data: {
        metadata: { organizationId: organization.id, plan },
      },
    });
    return { id: session.id, url: session.url };
  }

  async createPortal(auth: AuthContext) {
    const stripe = this.client();
    const organization = await this.organization(auth.organizationId);
    if (!organization.stripeCustomerId) {
      throw new BadRequestException("This organization does not have a billing customer yet.");
    }
    const session = await stripe.billingPortal.sessions.create({
      customer: organization.stripeCustomerId,
      return_url: `${process.env.COMMERCIAL_WEB_URL ?? "http://localhost:4100"}/portal/billing`,
    });
    return { id: session.id, url: session.url };
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    const stripe = this.client();
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret || !signature) {
      throw new BadRequestException("Stripe webhook is not configured.");
    }

    const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
    const existing = await this.database.one<StripeEventRow>(
      `SELECT id,status FROM "StripeEvent" WHERE id = $1`,
      [event.id],
    );
    if (existing?.status === "PROCESSED") {
      return { received: true, duplicate: true };
    }

    await this.database.query(
      `INSERT INTO "StripeEvent" (id,type,status,attempts,"lastError","updatedAt")
       VALUES ($1,$2,'PROCESSING',1,NULL,CURRENT_TIMESTAMP)
       ON CONFLICT (id)
       DO UPDATE SET status = 'PROCESSING', attempts = "StripeEvent".attempts + 1,
                     "lastError" = NULL, "updatedAt" = CURRENT_TIMESTAMP`,
      [event.id, event.type],
    );

    try {
      if (
        event.type === "customer.subscription.created" ||
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted"
      ) {
        await this.processSubscription(event.data.object);
      } else if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        if (typeof session.subscription === "string") {
          const subscription = await stripe.subscriptions.retrieve(session.subscription, {
            expand: ["items.data.price"],
          });
          await this.processSubscription(subscription);
        }
      }

      await this.database.query(
        `UPDATE "StripeEvent"
         SET status = 'PROCESSED', "processedAt" = CURRENT_TIMESTAMP,
             "updatedAt" = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [event.id],
      );
      return { received: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown webhook error";
      await this.database.query(
        `UPDATE "StripeEvent"
         SET status = 'FAILED', "lastError" = $2, "updatedAt" = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [event.id, message.slice(0, 2000)],
      );
      this.logger.error(`Stripe event ${event.id} failed: ${message}`);
      throw error;
    }
  }

  private async processSubscription(subscription: Stripe.Subscription) {
    const customerId = typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

    let organizationId = subscription.metadata.organizationId;
    if (!organizationId) {
      const organization = await this.database.one<{ id: string }>(
        `SELECT id FROM "Organization" WHERE "stripeCustomerId" = $1`,
        [customerId],
      );
      organizationId = organization?.id ?? "";
    }
    if (!organizationId) {
      throw new BadRequestException("Stripe subscription is not linked to an organization.");
    }

    const priceId = subscription.items.data[0]?.price.id;
    const plan = this.resolvePlan(subscription.metadata.plan, priceId);
    const periodEnds = subscription.items.data
      .map((item) => item.current_period_end)
      .filter((value): value is number => typeof value === "number");
    const currentPeriodEnd = periodEnds.length
      ? new Date(Math.max(...periodEnds) * 1000)
      : null;

    await this.database.query(
      `UPDATE "Organization"
       SET "stripeCustomerId" = COALESCE("stripeCustomerId", $2),
           "stripeSubscriptionId" = $3,
           "subscriptionStatus" = $4,
           "subscriptionPlan" = $5,
           "subscriptionCurrentPeriodEnd" = $6,
           "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [organizationId, customerId, subscription.id, subscription.status, plan, currentPeriodEnd],
    );

    await this.licenses.syncSubscriptionLicense({
      organizationId,
      plan,
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      currentPeriodEnd,
    });
  }

  private resolvePlan(metadataPlan: string | undefined, priceId: string | undefined): CommercialPlan {
    if (metadataPlan && isCommercialPlan(metadataPlan)) return metadataPlan;
    const entries: Array<[CommercialPlan, string | undefined]> = [
      ["professional", process.env.STRIPE_PRICE_PROFESSIONAL],
      ["agency", process.env.STRIPE_PRICE_AGENCY],
      ["enterprise", process.env.STRIPE_PRICE_ENTERPRISE],
    ];
    const matched = entries.find(([, configuredPrice]) => configuredPrice && configuredPrice === priceId);
    if (!matched) throw new BadRequestException("Unable to map the Stripe price to a SearchWeave plan.");
    return matched[0];
  }
}
