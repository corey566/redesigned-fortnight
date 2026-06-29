import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import docs from "../apps/commercial-web/content/docs.json" with { type: "json" };

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("No port"));
      server.close(() => resolve(address.port));
    });
  });
}

async function waitFor(url, child) {
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`Web server exited with ${child.exitCode}.`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error("Web server did not become ready.");
}

const port = await freePort();
const child = spawn(
  process.execPath,
  [
    "../../node_modules/next/dist/bin/next",
    "start",
    "-p",
    String(port),
    "-H",
    "127.0.0.1",
  ],
  {
    cwd: `${process.cwd()}/apps/commercial-web`,
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
child.stderr.on("data", (chunk) => { logs += chunk.toString(); });

try {
  const base = `http://127.0.0.1:${port}`;
  await waitFor(base, child);
  const routes = [
    "/",
    "/product",
    "/features",
    "/pricing",
    "/security",
    "/contact",
    "/changelog",
    "/status",
    "/privacy",
    "/terms",
    "/docs",
    "/portal/login",
    "/portal/register",
    "/portal",
    "/portal/billing",
    "/portal/downloads",
    "/portal/licenses",
    "/portal/support",
    "/admin",
    "/admin/organizations",
    "/admin/licenses",
    "/admin/releases",
    "/admin/support",
    "/admin/leads",
    ...docs.map((doc) => `/docs/${doc.slug}`),
  ];

  const clientGatedRoutes = new Set([
    "/portal",
    "/portal/billing",
    "/portal/downloads",
    "/portal/licenses",
    "/portal/support",
    "/admin",
    "/admin/organizations",
    "/admin/licenses",
    "/admin/releases",
    "/admin/support",
    "/admin/leads",
  ]);
  const discoveredLinks = new Set();
  for (const route of routes) {
    const response = await fetch(`${base}${route}`);
    assert.equal(response.status, 200, `${route} returned ${response.status}`);
    const html = await response.text();
    assert.ok(html.length > 1000, `${route} returned unexpectedly little content.`);
    assert.ok(!html.includes("Application error"), `${route} rendered an application error.`);
    if (!clientGatedRoutes.has(route)) {
      assert.ok(/<h1[\s>]/i.test(html), `${route} does not contain an H1.`);
    }
    for (const match of html.matchAll(/href=["'](\/[a-zA-Z0-9_?&=/#.%-]*)["']/g)) {
      const href = match[1].split("#", 1)[0];
      if (href) discoveredLinks.add(href);
    }
  }

  for (const href of discoveredLinks) {
    const response = await fetch(`${base}${href}`, { redirect: "manual" });
    assert.ok(response.status < 400, `${href} returned ${response.status}`);
  }

  const missing = await fetch(`${base}/docs/not/a/real/page`);
  assert.equal(missing.status, 404);
  const missingHtml = await missing.text();
  assert.ok(missingHtml.includes("This guide does not exist."));

  console.log(`Web HTTP smoke test passed for ${routes.length} routes and ${discoveredLinks.size} internal links.`);
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  if (child.exitCode === null) {
    child.kill("SIGTERM");
    await new Promise((resolve) => child.once("exit", resolve));
  }
}
