import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import net from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import Stripe from "stripe";
import { canonicalize } from "../apps/commercial-api/dist/common/crypto.js";
import { createPublicKey, verify } from "node:crypto";

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Unable to allocate a test port.")));
        return;
      }
      const port = address.port;
      server.close(() => resolve(port));
    });
  });
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with ${code ?? signal}`));
    });
  });
}

function keyPair() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  return {
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(),
  };
}

async function waitFor(url, child) {
  const started = Date.now();
  while (Date.now() - started < 20_000) {
    if (child.exitCode !== null) {
      throw new Error(`Commercial API exited before becoming ready (${child.exitCode}).`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("Commercial API did not become ready within 20 seconds.");
}

async function request(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  return { response, body };
}

console.log("[integration] allocating ports");
const databasePort = await freePort();
const apiPort = await freePort();
console.log("[integration] starting PGlite");
const db = await PGlite.create({ extensions: { pgcrypto } });
const socketServer = new PGLiteSocketServer({
  db,
  port: databasePort,
  host: "127.0.0.1",
  maxConnections: 20,
});
await socketServer.start();
console.log(`[integration] database listening on ${databasePort}`);

const licenseKeys = keyPair();
const releaseKeys = keyPair();
const env = {
  ...process.env,
  NODE_ENV: "test",
  APP_VERSION: "5.0.0-test",
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${databasePort}/template1`,
  DATABASE_POOL_MAX: "8",
  COMMERCIAL_API_BIND: "127.0.0.1",
  COMMERCIAL_API_PORT: String(apiPort),
  API_PREFIX: "api/v1",
  CORS_ORIGINS: "http://127.0.0.1:4100",
  COMMERCIAL_WEB_URL: "http://127.0.0.1:4100",
  REGISTRATION_ENABLED: "true",
  SESSION_TTL_HOURS: "12",
  PASSWORD_PEPPER: "integration-password-pepper-123456789012345678901234567890",
  LICENSE_KEY_ENCRYPTION_KEY: "integration-license-encryption-123456789012345678901234567890",
  LICENSE_PRIVATE_KEY: licenseKeys.privateKey,
  LICENSE_PUBLIC_KEY: licenseKeys.publicKey,
  RELEASE_PRIVATE_KEY: releaseKeys.privateKey,
  RELEASE_PUBLIC_KEY: releaseKeys.publicKey,
  LICENSE_OFFLINE_GRACE_DAYS: "10",
  BOOTSTRAP_ADMIN_EMAIL: "admin@integration.test",
  BOOTSTRAP_ADMIN_PASSWORD: "IntegrationPassword123!",
  BOOTSTRAP_ORGANIZATION_NAME: "Integration Organization",
  BOOTSTRAP_ORGANIZATION_SLUG: "integration-org",
  BOOTSTRAP_LICENSE_KEY: "sw_live_integration_123456789012345678901234567890123456",
  STRIPE_SECRET_KEY: "sk_test_local_only",
  STRIPE_WEBHOOK_SECRET: "whsec_searchweave_integration",
  STRIPE_PRICE_PROFESSIONAL: "price_professional",
  STRIPE_PRICE_AGENCY: "price_agency",
  STRIPE_PRICE_ENTERPRISE: "price_enterprise",
};

let api;
let output = "";
try {
  console.log("[integration] running migrations");
  await runCommand(process.execPath, ["apps/commercial-api/dist/scripts/migrate.js"], {
    cwd: process.cwd(),
    env,
  });
  console.log("[integration] seeding database");
  await runCommand(process.execPath, ["apps/commercial-api/dist/scripts/seed.js"], {
    cwd: process.cwd(),
    env,
  });

  console.log("[integration] starting API");
  api = spawn(process.execPath, ["apps/commercial-api/dist/main.js"], {
    cwd: process.cwd(),
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  api.stdout.on("data", (chunk) => { output += chunk.toString(); });
  api.stderr.on("data", (chunk) => { output += chunk.toString(); });

  const base = `http://127.0.0.1:${apiPort}/api/v1`;
  await waitFor(`${base}/health/ready`, api);
  console.log("[integration] API ready");

  let result = await request(base, "/leads", {
    method: "POST",
    body: JSON.stringify({
      name: "Integration Prospect",
      email: "prospect@integration.test",
      company: "Integration Co",
      message: "Requesting a demo",
      source: "automated-test",
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.accepted, true);

  result = await request(base, "/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: env.BOOTSTRAP_ADMIN_EMAIL,
      password: env.BOOTSTRAP_ADMIN_PASSWORD,
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.role, "OWNER");
  const cookie = result.response.headers.get("set-cookie")?.split(";", 1)[0];
  assert.ok(cookie, "Login did not set a session cookie.");
  const organizationId = result.body.organization.id;

  result = await request(base, "/billing/summary", { headers: { Cookie: cookie } });
  assert.equal(result.response.status, 200);
  assert.equal(result.body.configured, true);

  const stripePayload = JSON.stringify({
    id: "evt_integration_subscription_001",
    object: "event",
    api_version: "2026-06-29",
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: "sub_integration_agency_001",
        object: "subscription",
        customer: "cus_integration_001",
        status: "active",
        metadata: { organizationId, plan: "agency" },
        items: {
          object: "list",
          data: [{
            id: "si_integration_001",
            object: "subscription_item",
            current_period_end: Math.floor(Date.now() / 1000) + 2_592_000,
            price: { id: "price_agency", object: "price" },
          }],
        },
      },
    },
    livemode: false,
    pending_webhooks: 1,
    request: { id: null, idempotency_key: null },
    type: "customer.subscription.updated",
  });
  const stripeHeader = Stripe.webhooks.generateTestHeaderString({
    payload: stripePayload,
    secret: env.STRIPE_WEBHOOK_SECRET,
  });

  result = await request(base, "/billing/webhook", {
    method: "POST",
    headers: { "stripe-signature": stripeHeader },
    body: stripePayload,
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.received, true);

  result = await request(base, "/billing/webhook", {
    method: "POST",
    headers: { "stripe-signature": stripeHeader },
    body: stripePayload,
  });
  assert.equal(result.body.duplicate, true);

  result = await request(base, "/licenses", { headers: { Cookie: cookie } });
  assert.equal(result.response.status, 200);
  const agencyLicense = result.body.find((license) => license.source === "STRIPE");
  assert.equal(agencyLicense.edition, "agency");
  assert.match(agencyLicense.activationKey, /^sw_live_/);

  const installationId = "11111111-1111-4111-8111-111111111111";
  const fingerprint = "integration-fingerprint-12345678901234567890";
  result = await request(base, "/licenses/activate", {
    method: "POST",
    body: JSON.stringify({
      activationKey: agencyLicense.activationKey,
      installationId,
      installationName: "Integration Server",
      fingerprint,
      appVersion: "5.0.0",
    }),
  });
  assert.equal(result.response.status, 201);
  const document = result.body;
  assert.equal(
    verify(
      null,
      Buffer.from(canonicalize(document.payload)),
      createPublicKey(document.publicKey.replace(/\\n/g, "\n")),
      Buffer.from(document.signature, "base64"),
    ),
    true,
  );

  result = await request(base, "/licenses/refresh", {
    method: "POST",
    body: JSON.stringify({
      activationId: document.payload.activationId,
      installationId,
      fingerprint,
      appVersion: "5.0.1",
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.payload.activationId, document.payload.activationId);
  assert.equal(result.body.payload.installationId, installationId);

  result = await request(base, "/support/tickets", {
    method: "POST",
    headers: { Cookie: cookie, Origin: env.COMMERCIAL_WEB_URL },
    body: JSON.stringify({
      subject: "Integration support ticket",
      message: "Testing support creation.",
      priority: "NORMAL",
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.subject, "Integration support ticket");

  result = await request(base, "/releases", {
    method: "POST",
    headers: { Cookie: cookie, Origin: env.COMMERCIAL_WEB_URL },
    body: JSON.stringify({
      version: "5.0.0-integration",
      channel: "STABLE",
      artifactUrl: "https://downloads.integration.test/searchweave.tar.gz",
      artifactSha256: "a".repeat(64),
      notes: "Integration release",
      publish: true,
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.isPublished, true);

  result = await request(base, "/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: "customer@integration.test",
      password: "CustomerPassword123!",
      displayName: "Customer User",
      organizationName: "Customer Organization",
      organizationSlug: "customer-organization",
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.role, "OWNER");

  result = await request(
    base,
    `/licenses/activations/${document.payload.activationId}/deactivate`,
    {
      method: "POST",
      headers: { Cookie: cookie, Origin: env.COMMERCIAL_WEB_URL },
      body: JSON.stringify({}),
    },
  );
  assert.equal(result.response.status, 201);
  assert.equal(result.body.ok, true);

  result = await request(base, "/licenses/refresh", {
    method: "POST",
    body: JSON.stringify({
      activationId: document.payload.activationId,
      installationId,
      fingerprint,
      appVersion: "5.0.2",
    }),
  });
  assert.equal(result.response.status, 403);

  result = await request(base, "/auth/logout", {
    method: "POST",
    headers: { Cookie: cookie, Origin: env.COMMERCIAL_WEB_URL },
    body: JSON.stringify({}),
  });
  assert.equal(result.response.status, 201);

  result = await request(base, "/auth/me", { headers: { Cookie: cookie } });
  assert.equal(result.response.status, 401);

  console.log("Commercial stack integration test passed.");
} catch (error) {
  console.error(output);
  throw error;
} finally {
  console.log("[integration] cleaning up");
  if (api && api.exitCode === null) {
    api.kill("SIGTERM");
    await new Promise((resolve) => api.once("exit", resolve));
  }
  await socketServer.stop();
  await db.close();
}
