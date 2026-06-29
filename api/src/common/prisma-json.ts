export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}
export type JsonInputValue = Exclude<JsonValue, null>;

/**
 * Convert arbitrary application data to a JSON-safe Prisma input value.
 * Undefined properties, Dates, class instances, and other non-JSON values are
 * normalized by a serialize/parse round trip before reaching Prisma.
 */
export function jsonInput(value: unknown, fallback: JsonInputValue = {}): JsonInputValue {
  if (value === undefined || value === null) return fallback;
  const serialized = JSON.stringify(value);
  if (serialized === undefined) return fallback;
  const parsed = JSON.parse(serialized) as JsonValue;
  return parsed === null ? fallback : parsed;
}
