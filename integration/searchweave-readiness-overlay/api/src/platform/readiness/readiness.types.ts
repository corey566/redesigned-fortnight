export type CapabilityKey =
  | "crawler"
  | "competitorAnalysis"
  | "aiGeneration"
  | "cloudflare"
  | "domainManagement"
  | "externalDeployment"
  | "publishing"
  | "googleSearchConsole"
  | "backups"
  | "updates";

export type CapabilityStatus =
  | "ready"
  | "needs_configuration"
  | "license_blocked"
  | "unavailable"
  | "degraded";

export interface MissingRequirement {
  key: string;
  label: string;
  reason: string;
  settingsRoute: string;
  docsRoute: string;
  actionLabel?: string;
}

export interface CapabilityDefinition {
  key: CapabilityKey;
  label: string;
  description: string;
  licenseFeatures: string[];
  requiredEnvironment?: string[];
  integrations?: string[];
  settingsRoute: string;
  docsRoute: string;
}

export interface CapabilityReadiness {
  key: CapabilityKey;
  label: string;
  description: string;
  status: CapabilityStatus;
  ready: boolean;
  message: string;
  missing: MissingRequirement[];
  settingsRoute: string;
  docsRoute: string;
}

export interface SystemReadiness {
  version: string;
  generatedAt: string;
  license: unknown;
  ready: boolean;
  capabilities: CapabilityReadiness[];
}
