import {
  CapabilityPreconditionError,
} from "../features/readiness/types";
import {
  showSetupRequired,
} from "../features/readiness/readinessEvents";

function mergeHeaders(
  first?: HeadersInit,
  second?: HeadersInit,
): Headers {
  const headers = new Headers(first);
  const extra = new Headers(second);

  extra.forEach((value, key) => headers.set(key, value));
  return headers;
}

export async function apiFetch<T>(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<T> {
  const headers = mergeHeaders(
    {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    init.headers,
  );

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: init.credentials ?? "include",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (response.status === 428) {
    const error = data as CapabilityPreconditionError;
    showSetupRequired(error);
    throw new Error(error.message);
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data
        ? String((data as { message: unknown }).message)
        : `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return data as T;
}
