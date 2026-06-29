import {
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LicenseService } from "../license/license.service";
import {
  INTEGRATION_STATUS_PROVIDER,
  IntegrationStatusProvider,
} from "./integration-status.provider";
import { CAPABILITY_REGISTRY } from "./readiness.registry";
import {
  CapabilityKey,
  CapabilityReadiness,
  MissingRequirement,
  SystemReadiness,
} from "./readiness.types";

@Injectable()
export class ReadinessService {
  constructor(
    private readonly config: ConfigService,
    private readonly licenses: LicenseService,
    @Inject(INTEGRATION_STATUS_PROVIDER)
    private readonly integrations: IntegrationStatusProvider,
  ) {}

  async getSystemReadiness(): Promise<SystemReadiness> {
    const capabilities = await Promise.all(
      Object.keys(CAPABILITY_REGISTRY).map((key) =>
        this.getCapability(key as CapabilityKey),
      ),
    );
    const license = await this.licenses.getStatus();

    return {
      version: this.config.get<string>("APP_VERSION") ?? "5.0.0-v1",
      generatedAt: new Date().toISOString(),
      license,
      ready:
        license.canRun &&
        capabilities.every(
          (capability) =>
            capability.status === "ready" ||
            capability.status === "degraded",
        ),
      capabilities,
    };
  }

  async getCapability(key: CapabilityKey): Promise<CapabilityReadiness> {
    const definition = CAPABILITY_REGISTRY[key];

    if (!definition) {
      throw new NotFoundException(`Unknown capability: ${key}`);
    }

    const missing: MissingRequirement[] = [];

    const licenseStatus = await this.licenses.requireFeatures(
      definition.licenseFeatures,
    );

    if (!licenseStatus.canRun) {
      return {
        key,
        label: definition.label,
        description: definition.description,
        status: "license_blocked",
        ready: false,
        message: licenseStatus.message,
        missing: [
          {
            key: "license",
            label: "Valid SearchWeave license",
            reason: licenseStatus.message,
            settingsRoute: "/app/settings/license",
            docsRoute: "/docs/licensing/activation",
            actionLabel: "Open license settings",
          },
        ],
        settingsRoute: "/app/settings/license",
        docsRoute: "/docs/licensing/activation",
      };
    }

    for (const variable of definition.requiredEnvironment ?? []) {
      const value = this.config.get<string>(variable);

      if (!value?.trim()) {
        missing.push({
          key: variable,
          label: variable,
          reason: `${variable} has not been configured.`,
          settingsRoute: definition.settingsRoute,
          docsRoute: definition.docsRoute,
          actionLabel: "Configure now",
        });
      }
    }

    for (const integration of definition.integrations ?? []) {
      const status = await this.integrations.getStatus(integration);

      if (!status.configured || !status.healthy) {
        missing.push({
          key: integration,
          label: this.integrationLabel(integration),
          reason: status.message,
          settingsRoute: definition.settingsRoute,
          docsRoute: definition.docsRoute,
          actionLabel: "Open configuration",
        });
      }
    }

    if (missing.length > 0) {
      return {
        key,
        label: definition.label,
        description: definition.description,
        status: "needs_configuration",
        ready: false,
        message: `${definition.label} requires configuration before it can run.`,
        missing,
        settingsRoute: definition.settingsRoute,
        docsRoute: definition.docsRoute,
      };
    }

    return {
      key,
      label: definition.label,
      description: definition.description,
      status: "ready",
      ready: true,
      message: `${definition.label} is ready.`,
      missing: [],
      settingsRoute: definition.settingsRoute,
      docsRoute: definition.docsRoute,
    };
  }

  async preflight(keys: CapabilityKey[]): Promise<CapabilityReadiness[]> {
    const uniqueKeys = [...new Set(keys)];
    return Promise.all(uniqueKeys.map((key) => this.getCapability(key)));
  }

  private integrationLabel(key: string): string {
    const labels: Record<string, string> = {
      ai: "AI provider",
      cloudflare: "Cloudflare account",
      externalServer: "External deployment server",
      publishing: "Publishing configuration",
      google: "Google integration",
      backupStorage: "Backup storage",
    };

    return labels[key] ?? key;
  }
}
