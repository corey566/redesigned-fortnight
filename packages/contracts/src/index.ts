export type Edition = "trial" | "professional" | "agency" | "enterprise";
export type ReleaseChannel = "stable" | "early" | "security";

export interface SignedLicensePayload {
  licenseId: string;
  customerName: string;
  organizationId: string;
  product: "SearchWeave";
  edition: Edition | string;
  features: string[];
  limits: Record<string, number>;
  issuedAt: string;
  expiresAt?: string;
  installationId: string;
  activationId: string;
  offlineGraceDays: number;
}

export interface SignedLicenseDocument {
  payload: SignedLicensePayload;
  signature: string;
  publicKey: string;
}

export interface ReleaseManifest {
  product: "SearchWeave";
  version: string;
  channel: ReleaseChannel;
  publishedAt: string;
  minimumVersion?: string;
  artifactUrl: string;
  sha256: string;
  notes: string;
  signature: string;
}
