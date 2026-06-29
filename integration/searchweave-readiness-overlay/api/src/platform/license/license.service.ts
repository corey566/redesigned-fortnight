import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createPublicKey, timingSafeEqual, verify } from "node:crypto";
import { promises as fs } from "node:fs";
import { dirname } from "node:path";
import {
  ActivateCommercialLicenseInput,
  LicensePayload,
  LicenseStatus,
  SignedLicenseDocument,
} from "./license.types";

function canonicalize(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? "null" : encoded;
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
    .join(",")}}`;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function normalizePem(value: string): string {
  return value.trim().replace(/\\n/g, "\n");
}

@Injectable()
export class LicenseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LicenseService.name);
  private cachedStatus: LicenseStatus | null = null;
  private refreshTimer: NodeJS.Timeout | null = null;
  private lastServerRefreshAt: string | undefined;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.cachedStatus = await this.loadStatus();
    this.logger.log(
      `License state: ${this.cachedStatus.state} — ${this.cachedStatus.message}`,
    );

    const enforcementEnabled = this.cachedStatus.enforcementEnabled;
    const autoRefresh = parseBoolean(
      this.config.get<string>("LICENSE_AUTO_REFRESH"),
      true,
    );
    const commercialUrl = this.commercialLicenseUrl(false);

    if (!enforcementEnabled || !autoRefresh || !commercialUrl) return;

    // A failed central refresh must never destroy a still-valid locally signed
    // entitlement. The cached document remains authoritative until its expiry
    // and configured offline grace period have elapsed.
    if (this.cachedStatus.payload?.activationId) {
      void this.refreshCommercialLicense().catch((error: unknown) => {
        this.logger.warn(this.errorMessage("Automatic license refresh failed", error));
      });
    }

    const intervalHours = Math.max(
      1,
      Number(this.config.get<string>("LICENSE_REFRESH_INTERVAL_HOURS") ?? "12") || 12,
    );
    this.refreshTimer = setInterval(() => {
      void this.refreshCommercialLicense().catch((error: unknown) => {
        this.logger.warn(this.errorMessage("Scheduled license refresh failed", error));
      });
    }, intervalHours * 60 * 60 * 1000);
    this.refreshTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.refreshTimer = null;
  }

  async getStatus(forceRefresh = false): Promise<LicenseStatus> {
    if (!this.cachedStatus || forceRefresh) {
      this.cachedStatus = await this.loadStatus();
    }

    return {
      ...this.cachedStatus,
      lastServerRefreshAt: this.lastServerRefreshAt,
    };
  }

  async requireFeatures(features: string[]): Promise<LicenseStatus> {
    const status = await this.getStatus();

    if (!status.enforcementEnabled) return status;
    if (!status.canRun || !status.payload) return status;

    const entitled = new Set(status.payload.features ?? []);
    const missingFeatures = features.filter(
      (feature) => !entitled.has(feature) && !entitled.has("*"),
    );

    if (missingFeatures.length === 0) return status;

    return {
      ...status,
      valid: false,
      canRun: false,
      message: `The current license does not include: ${missingFeatures.join(", ")}.`,
      missingFeatures,
    };
  }

  async activateCommercialLicense(
    input: ActivateCommercialLicenseInput,
  ): Promise<LicenseStatus> {
    const installation = this.installationIdentity();
    const document = await this.postCommercialLicense("activate", {
      activationKey: input.activationKey,
      installationId: installation.installationId,
      installationName: installation.installationName,
      fingerprint: installation.fingerprint,
      appVersion: installation.appVersion,
    });

    this.assertDocumentMatchesInstallation(document, installation.installationId);
    await this.persistVerifiedDocument(document);
    this.lastServerRefreshAt = new Date().toISOString();
    this.cachedStatus = await this.loadStatus();
    return this.getStatus();
  }

  async refreshCommercialLicense(): Promise<LicenseStatus> {
    const local = await this.readLicenseDocument();
    if (!local?.payload.activationId) {
      throw new BadRequestException(
        "This installation has not been activated with the commercial license server.",
      );
    }

    const installation = this.installationIdentity();
    const document = await this.postCommercialLicense("refresh", {
      activationId: local.payload.activationId,
      installationId: installation.installationId,
      fingerprint: installation.fingerprint,
      appVersion: installation.appVersion,
    });

    this.assertDocumentMatchesInstallation(document, installation.installationId);
    await this.persistVerifiedDocument(document);
    this.lastServerRefreshAt = new Date().toISOString();
    this.cachedStatus = await this.loadStatus();
    return this.getStatus();
  }

  private async loadStatus(): Promise<LicenseStatus> {
    const enforcementEnabled = parseBoolean(
      this.config.get<string>("LICENSE_ENFORCEMENT"),
      false,
    );

    if (!enforcementEnabled) {
      return {
        enforcementEnabled: false,
        state: "disabled",
        valid: true,
        canRun: true,
        message: "License enforcement is disabled for this installation.",
      };
    }

    const publicKeyValue = this.config.get<string>("LICENSE_PUBLIC_KEY");
    if (!publicKeyValue?.trim()) {
      return {
        enforcementEnabled: true,
        state: "invalid",
        valid: false,
        canRun: false,
        message: "LICENSE_PUBLIC_KEY is not configured.",
      };
    }

    let document: SignedLicenseDocument | null;
    try {
      document = await this.readLicenseDocument();
    } catch (error) {
      return {
        enforcementEnabled: true,
        state: "invalid",
        valid: false,
        canRun: false,
        message: this.errorMessage("License file could not be loaded", error),
      };
    }

    if (!document) {
      return {
        enforcementEnabled: true,
        state: "missing",
        valid: false,
        canRun: false,
        message: "No activated license file was found.",
      };
    }

    if (!document.payload || !document.signature) {
      return {
        enforcementEnabled: true,
        state: "invalid",
        valid: false,
        canRun: false,
        message: "The license document is incomplete.",
      };
    }

    if (!this.verifySignature(document.payload, document.signature, publicKeyValue)) {
      return {
        enforcementEnabled: true,
        state: "invalid",
        valid: false,
        canRun: false,
        message: "The license signature is invalid.",
      };
    }

    const configuredInstallationId = this.config
      .get<string>("SEARCHWEAVE_INSTALLATION_ID")
      ?.trim();
    if (
      configuredInstallationId &&
      document.payload.installationId &&
      document.payload.installationId !== configuredInstallationId
    ) {
      return {
        enforcementEnabled: true,
        state: "invalid",
        valid: false,
        canRun: false,
        message: "The license belongs to a different SearchWeave installation.",
      };
    }

    const now = Date.now();
    const expiresAt = document.payload.expiresAt
      ? new Date(document.payload.expiresAt)
      : null;

    if (!expiresAt || Number.isNaN(expiresAt.getTime())) {
      return {
        enforcementEnabled: true,
        state: "active",
        valid: true,
        canRun: true,
        message: "The license is active.",
        payload: document.payload,
      };
    }

    if (expiresAt.getTime() >= now) {
      return {
        enforcementEnabled: true,
        state: "active",
        valid: true,
        canRun: true,
        message: "The license is active.",
        payload: document.payload,
        expiresAt: expiresAt.toISOString(),
      };
    }

    const graceDays = Math.max(
      0,
      Number(
        document.payload.offlineGraceDays ??
          this.config.get<string>("LICENSE_OFFLINE_GRACE_DAYS") ??
          "10",
      ) || 0,
    );
    const graceEndsAt = new Date(expiresAt.getTime() + graceDays * 86_400_000);

    if (graceEndsAt.getTime() >= now) {
      return {
        enforcementEnabled: true,
        state: "grace",
        valid: true,
        canRun: true,
        message:
          "The license has expired, but this installation is operating within its offline grace period.",
        payload: document.payload,
        expiresAt: expiresAt.toISOString(),
        graceEndsAt: graceEndsAt.toISOString(),
      };
    }

    return {
      enforcementEnabled: true,
      state: "expired",
      valid: false,
      canRun: false,
      message: "The license and offline grace period have expired.",
      payload: document.payload,
      expiresAt: expiresAt.toISOString(),
      graceEndsAt: graceEndsAt.toISOString(),
    };
  }

  private installationIdentity() {
    const installationId = this.requiredConfig("SEARCHWEAVE_INSTALLATION_ID");
    const installationName =
      this.config.get<string>("SEARCHWEAVE_INSTALLATION_NAME")?.trim() ||
      "SearchWeave installation";
    const fingerprint = this.requiredConfig("SEARCHWEAVE_INSTALLATION_FINGERPRINT");
    if (fingerprint.length < 16) {
      throw new BadRequestException(
        "SEARCHWEAVE_INSTALLATION_FINGERPRINT must contain at least 16 characters.",
      );
    }
    return {
      installationId,
      installationName,
      fingerprint,
      appVersion: this.config.get<string>("APP_VERSION")?.trim() || "unknown",
    };
  }

  private commercialLicenseUrl(required = true): string | null {
    const value = this.config.get<string>("COMMERCIAL_LICENSE_URL")?.trim();
    if (!value) {
      if (required) {
        throw new ServiceUnavailableException(
          "COMMERCIAL_LICENSE_URL is not configured.",
        );
      }
      return null;
    }
    return value.replace(/\/+$/, "");
  }

  private requiredConfig(name: string): string {
    const value = this.config.get<string>(name)?.trim();
    if (!value) throw new BadRequestException(`${name} is not configured.`);
    return value;
  }

  private async postCommercialLicense(
    action: "activate" | "refresh",
    body: Record<string, unknown>,
  ): Promise<SignedLicenseDocument> {
    const baseUrl = this.commercialLicenseUrl(true);
    const timeoutMs = Math.max(
      1_000,
      Number(this.config.get<string>("LICENSE_SERVER_TIMEOUT_MS") ?? "15000") || 15_000,
    );
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/${action}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "User-Agent": `SearchWeave/${this.config.get<string>("APP_VERSION") ?? "unknown"}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as
        | SignedLicenseDocument
        | { message?: string | string[] }
        | null;

      if (!response.ok) {
        const rawMessage = data && "message" in data ? data.message : undefined;
        const message = Array.isArray(rawMessage)
          ? rawMessage.join(" ")
          : rawMessage || `Commercial license server returned HTTP ${response.status}.`;
        throw new BadGatewayException(message);
      }

      if (!data || !("payload" in data) || !("signature" in data)) {
        throw new BadGatewayException(
          "The commercial license server returned an invalid document.",
        );
      }
      return data as SignedLicenseDocument;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new ServiceUnavailableException("The commercial license server timed out.");
      }
      throw new ServiceUnavailableException(
        this.errorMessage("The commercial license server could not be reached", error),
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private async persistVerifiedDocument(document: SignedLicenseDocument): Promise<void> {
    const publicKeyValue = this.requiredConfig("LICENSE_PUBLIC_KEY");
    if (!this.verifySignature(document.payload, document.signature, publicKeyValue)) {
      throw new BadGatewayException(
        "The commercial server returned a license with an invalid signature.",
      );
    }

    if (document.publicKey) {
      const expected = normalizePem(publicKeyValue);
      const returned = normalizePem(document.publicKey);
      const expectedBytes = Buffer.from(expected);
      const returnedBytes = Buffer.from(returned);
      if (
        expectedBytes.length !== returnedBytes.length ||
        !timingSafeEqual(expectedBytes, returnedBytes)
      ) {
        throw new BadGatewayException(
          "The commercial server returned an unexpected license public key.",
        );
      }
    }

    const licenseFile = this.licenseFile();
    await fs.mkdir(dirname(licenseFile), { recursive: true, mode: 0o700 });
    const temporary = `${licenseFile}.${process.pid}.${Date.now()}.tmp`;
    const localDocument: SignedLicenseDocument = {
      payload: document.payload,
      signature: document.signature,
    };
    await fs.writeFile(temporary, `${JSON.stringify(localDocument, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    await fs.rename(temporary, licenseFile);
    await fs.chmod(licenseFile, 0o600).catch(() => undefined);
  }

  private assertDocumentMatchesInstallation(
    document: SignedLicenseDocument,
    installationId: string,
  ): void {
    if (document.payload.product !== "SearchWeave") {
      throw new BadGatewayException("The returned license is for another product.");
    }
    if (document.payload.installationId !== installationId) {
      throw new BadGatewayException(
        "The returned license does not match this installation.",
      );
    }
    if (!document.payload.activationId) {
      throw new BadGatewayException("The returned license has no activation identifier.");
    }
  }

  private licenseFile(): string {
    return this.config.get<string>("LICENSE_FILE")?.trim() || "/app/data/license.json";
  }

  private async readLicenseDocument(): Promise<SignedLicenseDocument | null> {
    try {
      const raw = await fs.readFile(this.licenseFile(), "utf8");
      const parsed = JSON.parse(raw) as SignedLicenseDocument;
      return parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  private verifySignature(
    payload: LicensePayload,
    signature: string,
    publicKeyValue: string,
  ): boolean {
    try {
      const normalizedKey = normalizePem(publicKeyValue);
      const publicKey = createPublicKey(
        normalizedKey.includes("BEGIN PUBLIC KEY")
          ? normalizedKey
          : Buffer.from(normalizedKey, "base64"),
      );
      const payloadBytes = Buffer.from(canonicalize(payload), "utf8");
      const signatureBytes = Buffer.from(signature, "base64");
      return verify(null, payloadBytes, publicKey, signatureBytes);
    } catch (error) {
      this.logger.error(this.errorMessage("License verification failed", error));
      return false;
    }
  }

  private errorMessage(prefix: string, error: unknown): string {
    return error instanceof Error ? `${prefix}: ${error.message}` : `${prefix}.`;
  }
}
