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

export interface CapabilityReadiness {
  key: string;
  label: string;
  description: string;
  status: CapabilityStatus;
  ready: boolean;
  message: string;
  missing: MissingRequirement[];
  settingsRoute: string;
  docsRoute: string;
}

export interface LicenseStatus {
  enforcementEnabled: boolean;
  state: string;
  valid: boolean;
  canRun: boolean;
  message: string;
  expiresAt?: string;
  graceEndsAt?: string;
  lastServerRefreshAt?: string;
  payload?: {
    customerName: string;
    edition: string;
    features: string[];
    activationId?: string;
    installationId?: string;
    limits?: Record<string, number>;
    offlineGraceDays?: number;
  };
}

export interface SystemReadiness {
  version: string;
  generatedAt: string;
  ready: boolean;
  license: LicenseStatus;
  capabilities: CapabilityReadiness[];
}

export interface CapabilityPreconditionError {
  statusCode: 428;
  code: "CAPABILITY_NOT_READY";
  message: string;
  capabilities: CapabilityReadiness[];
}
