import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";

const require = createRequire(import.meta.url);
const { LicenseService } = require(
  "../integration/searchweave-readiness-overlay/.build/api/platform/license/license.service.js",
);

function canonicalize(value) {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? "null" : encoded;
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  }
  return `{${Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
    .join(",")}}`;
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => { raw += chunk; });
    request.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); } catch (error) { reject(error); }
    });
    request.on("error", reject);
  });
}

const temporaryDirectory = await mkdtemp(join(tmpdir(), "searchweave-license-client-"));
const licenseFile = join(temporaryDirectory, "license.json");
const installationId = "22222222-2222-4222-8222-222222222222";
const activationId = "33333333-3333-4333-8333-333333333333";
const keys = generateKeyPairSync("ed25519");
const privateKey = keys.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const publicKey = keys.publicKey.export({ type: "spki", format: "pem" }).toString();
let activationRequests = 0;
let refreshRequests = 0;

function documentFor(body) {
  const payload = {
    licenseId: "44444444-4444-4444-8444-444444444444",
    customerName: "Integration Customer",
    organizationId: "55555555-5555-4555-8555-555555555555",
    product: "SearchWeave",
    edition: "agency",
    features: ["crawler", "ai", "cloudflare", "externalDeployment"],
    limits: { workspaces: 10, domains: 100 },
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    installationId: body.installationId,
    activationId,
    offlineGraceDays: 10,
  };
  return {
    payload,
    signature: sign(null, Buffer.from(canonicalize(payload)), privateKey).toString("base64"),
    publicKey,
  };
}

const server = createServer(async (request, response) => {
  try {
    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    const body = await readJson(request);
    if (request.url === "/activate") {
      activationRequests += 1;
      assert.equal(body.activationKey, "sw_live_test_activation_key_1234567890");
      assert.equal(body.installationId, installationId);
      assert.equal(body.fingerprint, "stable-integration-fingerprint-1234567890");
    } else if (request.url === "/refresh") {
      refreshRequests += 1;
      assert.equal(body.activationId, activationId);
      assert.equal(body.installationId, installationId);
    } else {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(documentFor(body)));
  } catch (error) {
    response.writeHead(500, { "content-type": "application/json" });
    response.end(JSON.stringify({ message: error instanceof Error ? error.message : String(error) }));
  }
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const address = server.address();
if (!address || typeof address === "string") throw new Error("Test server did not bind.");

const config = new ConfigService({
  LICENSE_ENFORCEMENT: "true",
  LICENSE_FILE: licenseFile,
  LICENSE_PUBLIC_KEY: publicKey,
  COMMERCIAL_LICENSE_URL: `http://127.0.0.1:${address.port}`,
  SEARCHWEAVE_INSTALLATION_ID: installationId,
  SEARCHWEAVE_INSTALLATION_NAME: "Integration SearchWeave",
  SEARCHWEAVE_INSTALLATION_FINGERPRINT: "stable-integration-fingerprint-1234567890",
  APP_VERSION: "5.0.0-test",
  LICENSE_AUTO_REFRESH: "false",
  LICENSE_SERVER_TIMEOUT_MS: "5000",
});
const service = new LicenseService(config);

try {
  const activated = await service.activateCommercialLicense({
    activationKey: "sw_live_test_activation_key_1234567890",
  });
  assert.equal(activated.state, "active");
  assert.equal(activated.canRun, true);
  assert.equal(activated.payload?.activationId, activationId);
  assert.equal(activationRequests, 1);

  const stored = JSON.parse(await readFile(licenseFile, "utf8"));
  assert.equal(stored.payload.installationId, installationId);
  assert.equal(stored.publicKey, undefined);
  if (process.platform !== "win32") {
    assert.equal((await stat(licenseFile)).mode & 0o777, 0o600);
  }

  const refreshed = await service.refreshCommercialLicense();
  assert.equal(refreshed.state, "active");
  assert.equal(refreshed.lastServerRefreshAt !== undefined, true);
  assert.equal(refreshRequests, 1);

  const entitlement = await service.requireFeatures(["crawler", "cloudflare"]);
  assert.equal(entitlement.canRun, true);
  const denied = await service.requireFeatures(["enterpriseSso"]);
  assert.equal(denied.canRun, false);
  assert.deepEqual(denied.missingFeatures, ["enterpriseSso"]);

  console.log("Readiness overlay commercial license client test passed.");
} finally {
  service.onModuleDestroy();
  await new Promise((resolve) => server.close(resolve));
  await rm(temporaryDirectory, { recursive: true, force: true });
}
