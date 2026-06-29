import { SetMetadata } from "@nestjs/common";
import { CapabilityKey } from "./readiness.types";

export const REQUIRED_CAPABILITIES_KEY =
  "searchweave:required-capabilities";

export const RequiresCapabilities = (...keys: CapabilityKey[]) =>
  SetMetadata(REQUIRED_CAPABILITIES_KEY, keys);
