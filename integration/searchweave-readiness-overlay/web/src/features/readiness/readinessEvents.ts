import { CapabilityPreconditionError } from "./types";

export const SETUP_REQUIRED_EVENT =
  "searchweave:setup-required";

export function showSetupRequired(
  detail: CapabilityPreconditionError,
): void {
  window.dispatchEvent(
    new CustomEvent<CapabilityPreconditionError>(
      SETUP_REQUIRED_EVENT,
      { detail },
    ),
  );
}
