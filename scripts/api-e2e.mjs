import { createPublicKey, randomUUID, verify } from "node:crypto";

const base = process.env.API_BASE_URL ?? "http://127.0.0.1:54102/api/v1";
const origin = process.env.E2E_ORIGIN ?? "http://localhost:4100";
const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL ?? "admin@searchweave.test";
const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (!adminPassword) throw new Error("BOOTSTRAP_ADMIN_PASSWORD is required for API E2E.");

class SessionClient {
  cookie = "";

  async request(path, { expected = 200, originHeader, ...init } = {}) {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (originHeader) headers.set("origin", originHeader);
    if (this.cookie) headers.set("cookie", this.cookie);

    const response = await fetch(`${base}${path}`, {
      ...init,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });

    const setCookies = response.headers.getSetCookie?.() ?? [];
    if (setCookies.length) {
      this.cookie = setCookies.map((item) => item.split(";", 1)[0]).join("; ");
    }

    const text = await response.text();
    let body;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    if (response.status !== expected) {
      throw new Error(`${init.method ?? "GET"} ${path}: expected ${expected}, received ${response.status}: ${text}`);
    }
    return { response, body };
  }
}

function canonicalize(value) {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  return `{${Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
    .join(",")}}`;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function ok(label) {
  console.log(`PASS ${label}`);
}

const anonymous = new SessionClient();
const admin = new SessionClient();
const customer = new SessionClient();

await anonymous.request("/health/ready");
ok("health and database readiness");

await anonymous.request("/auth/login", {
  expected: 401,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({ email: adminEmail, password: "incorrect-password" }),
});
ok("invalid credentials rejected");

await admin.request("/auth/login", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({ email: adminEmail, password: adminPassword }),
});
const adminIdentity = (await admin.request("/auth/me")).body;
assert(adminIdentity.user.isPlatformAdmin === true, "Bootstrap user is not a platform administrator.");
const organizations = (await admin.request("/organizations")).body;
assert(organizations.some((organization) => organization.id === adminIdentity.organization.id), "Administrator organization list is incomplete.");
ok("administrator login, session, and organization operations");

const requestId = "searchweave-e2e-request";
const requestIdResult = await admin.request("/auth/me", {
  headers: { "x-request-id": requestId },
});
assert(requestIdResult.response.headers.get("x-request-id") === requestId, "Request ID was not preserved.");
ok("request ID propagation");

await anonymous.request("/leads", {
  expected: 403,
  method: "POST",
  originHeader: "https://untrusted.example",
  body: JSON.stringify({ name: "Blocked", email: "blocked@example.test" }),
});
await anonymous.request("/leads", {
  expected: 201,
  method: "POST",
  body: JSON.stringify({ name: "Server Lead", email: "lead@example.test", message: "E2E" }),
});
ok("origin enforcement and server-to-server public request");

const unique = Date.now();
const registration = await customer.request("/auth/register", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({
    email: `customer-${unique}@example.test`,
    password: "Strong-Customer-Password-2026!",
    displayName: "E2E Customer",
    organizationName: `Customer Organization ${unique}`,
    organizationSlug: `customer-org-${unique}`,
  }),
});
const customerOrganizationId = registration.body.organization.id;
ok("customer organization registration");

const customerLicenseResult = await admin.request("/licenses", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({
    organizationId: customerOrganizationId,
    edition: "agency",
    featureKeys: ["crawler", "ai", "domains", "externalDeployment"],
    limits: { workspaces: 10, domains: 100, servers: 20 },
    maximumActivations: 3,
    offlineGraceDays: 10,
    notes: "Automated API validation license",
  }),
});
const customerActivationKey = customerLicenseResult.body.activationKey;
assert(customerActivationKey?.startsWith("sw_live_"), "Activation key was not returned.");

const customerLicenses = (await customer.request("/licenses")).body;
assert(customerLicenses.length > 0, "Customer license list is empty.");
assert(
  customerLicenses.every((license) => license.organizationId === customerOrganizationId),
  "Organization license isolation failed.",
);
ok("license issuance and organization isolation");

const installationId = randomUUID();
const fingerprint = "e2e-customer-fingerprint-0123456789";
const activation = await anonymous.request("/licenses/activate", {
  expected: 201,
  method: "POST",
  body: JSON.stringify({
    activationKey: customerActivationKey,
    installationId,
    installationName: "E2E Customer Server",
    fingerprint,
    appVersion: "5.0.0",
  }),
});
const activationId = activation.body.payload.activationId;

const refreshed = await anonymous.request("/licenses/refresh", {
  expected: 201,
  method: "POST",
  body: JSON.stringify({
    activationId,
    installationId,
    fingerprint,
    appVersion: "5.0.1",
  }),
});
const publicKey = createPublicKey(refreshed.body.publicKey.replace(/\\n/g, "\n"));
const signatureValid = verify(
  null,
  Buffer.from(canonicalize(refreshed.body.payload)),
  publicKey,
  Buffer.from(refreshed.body.signature, "base64"),
);
assert(signatureValid, "Signed license entitlement failed verification.");
ok("license activation, refresh, and Ed25519 signature");

const adminLicense = await admin.request("/licenses", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({
    organizationId: adminIdentity.organization.id,
    edition: "professional",
    featureKeys: ["crawler"],
    limits: { workspaces: 1 },
    maximumActivations: 1,
  }),
});
const adminInstallId = randomUUID();
const adminActivation = await anonymous.request("/licenses/activate", {
  expected: 201,
  method: "POST",
  body: JSON.stringify({
    activationKey: adminLicense.body.activationKey,
    installationId: adminInstallId,
    installationName: "Administrator installation",
    fingerprint: "e2e-admin-fingerprint-0123456789",
  }),
});
await customer.request(`/licenses/activations/${adminActivation.body.payload.activationId}/deactivate`, {
  expected: 403,
  method: "POST",
  originHeader: origin,
});
await customer.request(`/licenses/activations/${activationId}/deactivate`, {
  expected: 201,
  method: "POST",
  originHeader: origin,
});
ok("cross-organization activation isolation and own deactivation");

await customer.request("/support/tickets", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({
    subject: "E2E support request",
    message: "This validates organization-scoped support.",
    priority: "NORMAL",
  }),
});
const customerTickets = (await customer.request("/support/tickets")).body;
const adminTickets = (await admin.request("/support/tickets")).body;
assert(customerTickets.length > 0, "Customer support ticket missing.");
assert(adminTickets.length >= customerTickets.length, "Platform support cannot see customer tickets.");
ok("support ticket visibility");

const releaseVersion = `5.0.${unique}`;
await admin.request("/releases", {
  expected: 201,
  method: "POST",
  originHeader: origin,
  body: JSON.stringify({
    version: releaseVersion,
    channel: "STABLE",
    artifactUrl: `https://updates.example.test/releases/searchweave-${releaseVersion}.tar.zst`,
    artifactSha256: "a".repeat(64),
    notes: "Automated release validation",
    publish: true,
  }),
});
const latest = (await anonymous.request("/releases/latest/stable")).body;
assert(latest.version === releaseVersion, "Latest release does not match the published release.");
await admin.request("/releases?channel=invalid", { expected: 400 });
ok("signed release creation, publication, and channel validation");

await customer.request("/auth/logout", { expected: 403, method: "POST" });
await customer.request("/auth/logout", { expected: 201, method: "POST", originHeader: origin });
ok("cookie-authenticated mutation requires a trusted Origin");

console.log("SearchWeave commercial API E2E suite passed.");
