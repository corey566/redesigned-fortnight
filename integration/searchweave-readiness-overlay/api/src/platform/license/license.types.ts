export type LicenseState =
  | "disabled"
  | "missing"
  | "invalid"
  | "active"
  | "grace"
  | "expired";

export interface LicensePayload {
  licenseId: string;
  customerName: string;
  organizationId?: string;
  product: string;
  edition: string;
  features: string[];
  limits?: Record<string, number>;
  issuedAt: string;
  expiresAt?: string;
  installationId?: string;
  activationId?: string;
  offlineGraceDays?: number;
}

export interface SignedLicenseDocument {
  payload: LicensePayload;
  signature: string;
  /** Returned by the commercial server for convenience. The locally configured
   * public key remains authoritative and is always used for verification. */
  publicKey?: string;
}

export interface LicenseStatus {
  enforcementEnabled: boolean;
  state: LicenseState;
  valid: boolean;
  canRun: boolean;
  message: string;
  payload?: LicensePayload;
  expiresAt?: string;
  graceEndsAt?: string;
  missingFeatures?: string[];
  lastServerRefreshAt?: string;
}

export interface ActivateCommercialLicenseInput {
  activationKey: string;
}
