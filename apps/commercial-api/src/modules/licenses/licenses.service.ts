import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import type { PoolClient, QueryResultRow } from "pg";
import { DatabaseService } from "../../database/database.service.js";
import { AuditService } from "../../common/audit.service.js";
import {
  decryptSecret,
  encryptSecret,
  randomToken,
  sha256,
  signPayload,
} from "../../common/crypto.js";
import type { AuthContext } from "../../common/auth.types.js";
import type {
  ActivateLicenseDto,
  CreateLicenseDto,
  RefreshActivationDto,
} from "./licenses.dto.js";
import {
  isCommercialPlan,
  PLAN_ENTITLEMENTS,
  type CommercialPlan,
} from "./plans.js";

interface LicenseRow extends QueryResultRow {
  id: string;
  organizationId: string;
  organizationName?: string;
  product: string;
  activationKeyHash: string;
  activationKeyEncrypted: string | null;
  edition: string;
  status: string;
  featureKeys: string[];
  limits: Record<string, number>;
  startsAt: Date;
  expiresAt: Date | null;
  offlineGraceDays: number;
  maximumActivations: number;
  notes: string | null;
  source: string;
  sourceReference: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ActivationRow extends QueryResultRow {
  id: string;
  licenseId: string;
  installationId: string;
  installationName: string | null;
  fingerprintHash: string;
  status: string;
  activatedAt: Date;
  lastCheckedAt: Date;
  deactivatedAt: Date | null;
  appVersion: string | null;
  ipAddress: string | null;
}

interface SignedLicensePayload {
  licenseId: string;
  customerName: string;
  organizationId: string;
  product: "SearchWeave";
  edition: string;
  features: string[];
  limits: Record<string, number>;
  issuedAt: string;
  expiresAt?: string;
  installationId: string;
  activationId: string;
  offlineGraceDays: number;
}

export interface SubscriptionLicenseSync {
  organizationId: string;
  plan: CommercialPlan;
  subscriptionId: string;
  subscriptionStatus: string;
  currentPeriodEnd: Date | null;
}

@Injectable()
export class LicensesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateLicenseDto, auth: AuthContext) {
    const organization = await this.database.one<{ id: string; name: string }>(
      `SELECT id,name FROM "Organization" WHERE id = $1`,
      [dto.organizationId],
    );
    if (!organization) throw new NotFoundException("Organization not found.");

    const activationKey = `sw_live_${randomToken(36)}`;
    const license = await this.database.one<LicenseRow>(
      `INSERT INTO "License"
         ("organizationId","activationKeyHash","activationKeyEncrypted",edition,status,
          "featureKeys",limits,"expiresAt","maximumActivations","offlineGraceDays",
          notes,source,"updatedAt")
       VALUES ($1,$2,$3,$4,'ACTIVE',$5,$6::jsonb,$7,$8,$9,$10,'MANUAL',CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        organization.id,
        sha256(activationKey),
        encryptSecret(activationKey),
        dto.edition.trim(),
        [...new Set(dto.featureKeys.map((key) => key.trim()).filter(Boolean))],
        JSON.stringify(dto.limits),
        dto.expiresAt ? new Date(dto.expiresAt) : null,
        dto.maximumActivations,
        dto.offlineGraceDays ?? 10,
        dto.notes?.trim() ?? null,
      ],
    );
    if (!license) throw new Error("License insert failed.");

    await this.audit.record({
      action: "license.create",
      organizationId: organization.id,
      actorUserId: auth.userId,
      targetType: "License",
      targetId: license.id,
      metadata: {
        edition: license.edition,
        maximumActivations: license.maximumActivations,
      },
    });

    return {
      license: this.present(license, true),
      activationKey,
    };
  }

  async listForOrganization(organizationId: string, includeActivationKey = false) {
    const result = await this.database.query<LicenseRow & { activations: unknown[] }>(
      `${this.licenseListSelect()}
       WHERE l."organizationId" = $1
       GROUP BY l.id
       ORDER BY l."createdAt" DESC`,
      [organizationId],
    );
    return result.rows.map((row) => this.present(row, includeActivationKey));
  }

  async listAll() {
    const result = await this.database.query<
      LicenseRow & { activations: unknown[]; organization: unknown }
    >(
      `SELECT
         l.*,
         jsonb_build_object('id',o.id,'name',o.name,'slug',o.slug) AS organization,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'id',a.id,
               'installationId',a."installationId",
               'installationName',a."installationName",
               'status',a.status,
               'activatedAt',a."activatedAt",
               'lastCheckedAt',a."lastCheckedAt",
               'appVersion',a."appVersion"
             ) ORDER BY a."activatedAt" DESC
           ) FILTER (WHERE a.id IS NOT NULL),
           '[]'::jsonb
         ) AS activations
       FROM "License" l
       JOIN "Organization" o ON o.id = l."organizationId"
       LEFT JOIN "LicenseActivation" a ON a."licenseId" = l.id
       GROUP BY l.id,o.id
       ORDER BY l."createdAt" DESC
       LIMIT 500`,
    );
    return result.rows.map((row) => this.present(row, true));
  }

  async syncSubscriptionLicense(input: SubscriptionLicenseSync) {
    const entitlement = PLAN_ENTITLEMENTS[input.plan];
    const active = input.subscriptionStatus === "active" || input.subscriptionStatus === "trialing";
    const expired = input.subscriptionStatus === "canceled" || input.subscriptionStatus === "incomplete_expired";

    return this.database.transaction(async (client) => {
      const organization = await this.database.one<{ id: string; name: string }>(
        `SELECT id,name FROM "Organization" WHERE id = $1 FOR UPDATE`,
        [input.organizationId],
        client,
      );
      if (!organization) throw new NotFoundException("Organization not found.");

      const existing = await this.database.one<LicenseRow>(
        `SELECT * FROM "License"
         WHERE source = 'STRIPE' AND "sourceReference" = $1
         FOR UPDATE`,
        [input.subscriptionId],
        client,
      );

      const status = active ? "ACTIVE" : expired ? "EXPIRED" : "SUSPENDED";
      let activationKey: string | undefined;
      let license: LicenseRow | null;

      if (!existing) {
        activationKey = `sw_live_${randomToken(36)}`;
        license = await this.database.one<LicenseRow>(
          `INSERT INTO "License"
             ("organizationId","activationKeyHash","activationKeyEncrypted",edition,status,
              "featureKeys",limits,"expiresAt","maximumActivations","offlineGraceDays",
              notes,source,"sourceReference","updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,'STRIPE',$12,CURRENT_TIMESTAMP)
           RETURNING *`,
          [
            organization.id,
            sha256(activationKey),
            encryptSecret(activationKey),
            entitlement.edition,
            status,
            entitlement.features,
            JSON.stringify(entitlement.limits),
            input.currentPeriodEnd,
            entitlement.maximumActivations,
            entitlement.offlineGraceDays,
            `Managed automatically by Stripe subscription ${input.subscriptionId}.`,
            input.subscriptionId,
          ],
          client,
        );
      } else {
        license = await this.database.one<LicenseRow>(
          `UPDATE "License"
           SET edition = $2,
               status = $3,
               "featureKeys" = $4,
               limits = $5::jsonb,
               "expiresAt" = $6,
               "maximumActivations" = $7,
               "offlineGraceDays" = $8,
               "updatedAt" = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [
            existing.id,
            entitlement.edition,
            status,
            entitlement.features,
            JSON.stringify(entitlement.limits),
            input.currentPeriodEnd,
            entitlement.maximumActivations,
            entitlement.offlineGraceDays,
          ],
          client,
        );
      }

      if (!license) throw new Error("Subscription license synchronization failed.");
      return {
        license: this.present(license, true),
        activationKey: activationKey ?? this.tryDecrypt(license.activationKeyEncrypted),
      };
    }, "SERIALIZABLE");
  }

  async activate(dto: ActivateLicenseDto, ipAddress?: string) {
    const fingerprintHash = sha256(dto.fingerprint);

    const result = await this.database.transaction(async (client) => {
      const license = await this.database.one<LicenseRow>(
        `SELECT l.*, o.name AS "organizationName"
         FROM "License" l
         JOIN "Organization" o ON o.id = l."organizationId"
         WHERE l."activationKeyHash" = $1
         FOR UPDATE`,
        [sha256(dto.activationKey)],
        client,
      );
      this.assertUsable(license);

      const existing = await this.database.one<ActivationRow>(
        `SELECT * FROM "LicenseActivation"
         WHERE "licenseId" = $1 AND "installationId" = $2`,
        [license.id, dto.installationId],
        client,
      );

      if (existing) {
        if (existing.fingerprintHash !== fingerprintHash) {
          throw new ForbiddenException("The installation fingerprint does not match.");
        }
        const activation = await this.database.one<ActivationRow>(
          `UPDATE "LicenseActivation"
           SET status = 'ACTIVE',
               "installationName" = $2,
               "lastCheckedAt" = CURRENT_TIMESTAMP,
               "appVersion" = $3,
               "ipAddress" = $4,
               "deactivatedAt" = NULL
           WHERE id = $1
           RETURNING *`,
          [existing.id, dto.installationName.trim(), dto.appVersion ?? null, ipAddress ?? null],
          client,
        );
        if (!activation) throw new Error("Activation update failed.");
        return { license, activation };
      }

      const activeCount = await this.database.one<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "LicenseActivation"
         WHERE "licenseId" = $1 AND status = 'ACTIVE'`,
        [license.id],
        client,
      );
      if (Number(activeCount?.count ?? 0) >= license.maximumActivations) {
        throw new ConflictException("This license has reached its activation limit.");
      }

      const activation = await this.database.one<ActivationRow>(
        `INSERT INTO "LicenseActivation"
           ("licenseId","installationId","installationName","fingerprintHash",
            "appVersion","ipAddress")
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING *`,
        [license.id, dto.installationId, dto.installationName.trim(), fingerprintHash, dto.appVersion ?? null, ipAddress ?? null],
        client,
      );
      if (!activation) throw new Error("Activation insert failed.");
      return { license, activation };
    }, "SERIALIZABLE");

    await this.audit.record({
      action: "license.activate",
      organizationId: result.license.organizationId,
      targetType: "LicenseActivation",
      targetId: result.activation.id,
      ipAddress,
      metadata: {
        installationId: result.activation.installationId,
        appVersion: result.activation.appVersion,
      },
    });

    return this.signedDocument(
      result.license,
      result.license.organizationName ?? "Customer",
      result.activation,
    );
  }

  async refresh(dto: RefreshActivationDto, ipAddress?: string) {
    const record = await this.database.one<
      ActivationRow & LicenseRow & {
        organizationName: string;
        activationId: string;
        activationStatus: string;
      }
    >(
      `SELECT
         a.id AS "activationId",
         a."licenseId",a."installationId",a."installationName",
         a."fingerprintHash",a.status AS "activationStatus",
         a."activatedAt",a."lastCheckedAt",a."deactivatedAt",
         a."appVersion",a."ipAddress",
         l.*,o.name AS "organizationName"
       FROM "LicenseActivation" a
       JOIN "License" l ON l.id = a."licenseId"
       JOIN "Organization" o ON o.id = l."organizationId"
       WHERE a.id = $1 AND a."installationId" = $2`,
      [dto.activationId, dto.installationId],
    );

    if (!record) throw new UnauthorizedException("Activation not found.");
    if (record.fingerprintHash !== sha256(dto.fingerprint)) {
      throw new UnauthorizedException("Installation fingerprint mismatch.");
    }
    this.assertUsable(record);
    if (record.activationStatus !== "ACTIVE") {
      throw new ForbiddenException("This activation is not active.");
    }

    const updated = await this.database.one<ActivationRow>(
      `UPDATE "LicenseActivation"
       SET "lastCheckedAt" = CURRENT_TIMESTAMP,
           "appVersion" = $2,
           "ipAddress" = $3
       WHERE id = $1
       RETURNING *`,
      [dto.activationId, dto.appVersion ?? null, ipAddress ?? null],
    );
    if (!updated) throw new UnauthorizedException("Activation not found.");

    return this.signedDocument(record, record.organizationName, updated);
  }

  async deactivate(activationId: string, auth: AuthContext) {
    const activation = await this.database.one<ActivationRow & { organizationId: string }>(
      `SELECT a.*, l."organizationId"
       FROM "LicenseActivation" a
       JOIN "License" l ON l.id = a."licenseId"
       WHERE a.id = $1`,
      [activationId],
    );
    if (!activation) throw new NotFoundException("Activation not found.");
    if (activation.organizationId !== auth.organizationId && !auth.isPlatformAdmin) {
      throw new ForbiddenException();
    }

    await this.database.query(
      `UPDATE "LicenseActivation"
       SET status = 'DEACTIVATED', "deactivatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [activation.id],
    );
    await this.audit.record({
      action: "license.activation.deactivate",
      organizationId: activation.organizationId,
      actorUserId: auth.userId,
      targetType: "LicenseActivation",
      targetId: activation.id,
    });
    return { ok: true };
  }

  private licenseListSelect(): string {
    return `SELECT
       l.*,
       COALESCE(
         jsonb_agg(
           jsonb_build_object(
             'id',a.id,
             'installationId',a."installationId",
             'installationName',a."installationName",
             'status',a.status,
             'activatedAt',a."activatedAt",
             'lastCheckedAt',a."lastCheckedAt",
             'appVersion',a."appVersion"
           ) ORDER BY a."activatedAt" DESC
         ) FILTER (WHERE a.id IS NOT NULL),
         '[]'::jsonb
       ) AS activations
     FROM "License" l
     LEFT JOIN "LicenseActivation" a ON a."licenseId" = l.id`;
  }

  private assertUsable(license: LicenseRow | null): asserts license is LicenseRow {
    if (!license) throw new UnauthorizedException("Invalid activation key.");
    if (license.status !== "ACTIVE") {
      throw new ForbiddenException("This license is not active.");
    }
    const now = new Date();
    if (new Date(license.startsAt) > now) {
      throw new ForbiddenException("This license is not active yet.");
    }
    if (license.expiresAt && new Date(license.expiresAt) <= now) {
      throw new ForbiddenException("This license has expired.");
    }
  }

  private signedDocument(
    license: LicenseRow,
    customerName: string,
    activation: Pick<ActivationRow, "id" | "installationId">,
  ) {
    const privateKey = process.env.LICENSE_PRIVATE_KEY;
    const publicKey = process.env.LICENSE_PUBLIC_KEY;
    if (!privateKey || !publicKey) {
      throw new BadRequestException("License signing keys are not configured.");
    }

    const payload: SignedLicensePayload = {
      licenseId: license.id,
      customerName,
      organizationId: license.organizationId,
      product: "SearchWeave",
      edition: license.edition,
      features: license.featureKeys,
      limits: license.limits,
      issuedAt: new Date().toISOString(),
      expiresAt: license.expiresAt ? new Date(license.expiresAt).toISOString() : undefined,
      installationId: activation.installationId,
      activationId: activation.id,
      offlineGraceDays: license.offlineGraceDays,
    };

    return {
      payload,
      signature: signPayload(payload, privateKey),
      publicKey,
    };
  }

  private tryDecrypt(value: string | null): string | undefined {
    if (!value) return undefined;
    try {
      return decryptSecret(value);
    } catch {
      return undefined;
    }
  }

  private present<T extends LicenseRow>(license: T, includeActivationKey: boolean) {
    const {
      activationKeyHash: _activationKeyHash,
      activationKeyEncrypted,
      ...safe
    } = license;
    return {
      ...safe,
      activationKey: includeActivationKey ? this.tryDecrypt(activationKeyEncrypted) : undefined,
    };
  }
}

export { isCommercialPlan };
