import { readFile } from "node:fs/promises";

const envPath = process.argv[2] ?? ".env";
const raw = await readFile(envPath, "utf8");
const values = Object.fromEntries(
  raw.split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
    }),
);

const required = [
  "COMMERCIAL_WEB_URL",
  "DATABASE_URL",
  "POSTGRES_DB",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "PASSWORD_PEPPER",
  "LICENSE_KEY_ENCRYPTION_KEY",
  "BOOTSTRAP_ADMIN_EMAIL",
  "BOOTSTRAP_ADMIN_PASSWORD",
  "LICENSE_PRIVATE_KEY",
  "LICENSE_PUBLIC_KEY",
  "RELEASE_PRIVATE_KEY",
  "RELEASE_PUBLIC_KEY",
  "CORS_ORIGINS",
];

const errors = [];
for (const key of required) {
  if (!values[key]) errors.push(`${key} is missing.`);
}
for (const [key, value] of Object.entries(values)) {
  if (/CHANGE_ME|example\.com/i.test(value) && required.includes(key)) {
    errors.push(`${key} still contains a placeholder value.`);
  }
}
if ((values.PASSWORD_PEPPER ?? "").length < 32) errors.push("PASSWORD_PEPPER must be at least 32 characters.");
if ((values.LICENSE_KEY_ENCRYPTION_KEY ?? "").length < 32) errors.push("LICENSE_KEY_ENCRYPTION_KEY must be at least 32 characters.");
if ((values.BOOTSTRAP_ADMIN_PASSWORD ?? "").length < 14) errors.push("BOOTSTRAP_ADMIN_PASSWORD must be at least 14 characters.");

const origins = (values.CORS_ORIGINS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
for (const origin of origins) {
  if (!/^https:\/\/[^/]+(?::\d+)?$/.test(origin)) {
    errors.push(`CORS_ORIGINS contains an invalid production origin: ${origin}. Use an exact HTTPS origin without a trailing slash or path.`);
  }
}

if (errors.length) {
  console.error("Environment validation failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("Environment configuration passed baseline checks.");
