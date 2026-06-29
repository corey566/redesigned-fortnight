import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";

const docs = JSON.parse(
  await readFile(
    new URL("../apps/commercial-web/content/docs.json", import.meta.url),
    "utf8",
  ),
);

const port = Number(process.env.SMOKE_PORT ?? "4199");
const base = `http://127.0.0.1:${port}`;

function fetchWithTimeout(url, init = {}) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(8_000) });
}
const server = spawn(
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
    cwd: new URL("../apps/commercial-web", import.meta.url),
    env: {
      ...process.env,
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);

let serverOutput = "";
server.stdout.on("data", (chunk) => {
  serverOutput += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverOutput += chunk.toString();
});

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetchWithTimeout(base);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Standalone server did not become ready.\n${serverOutput}`);
}

const publicPaths = [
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
  ...docs.map((page) => `/docs/${page.slug}`),
];

try {
  await waitForServer();

  const errors = [];
  const discovered = new Set();

  for (const route of publicPaths) {
    const response = await fetchWithTimeout(`${base}${route}`, { redirect: "manual" });
    const body = await response.text();
    if (response.status >= 400) {
      errors.push(`${route}: HTTP ${response.status}`);
      continue;
    }
    if (body.trim().length < 250) {
      errors.push(`${route}: response body is unexpectedly small`);
    }
    if (!/<h1[\s>]/i.test(body)) {
      errors.push(`${route}: no H1 found`);
    }

    for (const match of body.matchAll(/href="(\/[^"#?]*)/g)) {
      const href = match[1];
      if (
        href.startsWith("/_next/") ||
        href.startsWith("/app") ||
        href.startsWith("/portal/")
      ) {
        continue;
      }
      discovered.add(href);
    }
  }

  for (const route of discovered) {
    const response = await fetchWithTimeout(`${base}${route}`, { redirect: "manual" });
    if (response.status >= 400) {
      errors.push(`discovered link ${route}: HTTP ${response.status}`);
    }
  }

  for (const page of docs) {
    for (const section of page.sections ?? []) {
      if (!section.image) continue;
      const response = await fetchWithTimeout(`${base}${section.image}`);
      if (!response.ok) {
        errors.push(`documentation image ${section.image}: HTTP ${response.status}`);
      }
    }
  }

  if (errors.length) {
    throw new Error(errors.join("\n"));
  }

  console.log(
    `HTTP smoke passed: ${publicPaths.length} routes, ` +
      `${discovered.size} discovered internal links, and documentation assets.`,
  );
} finally {
  server.kill("SIGTERM");
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      server.kill("SIGKILL");
      resolve();
    }, 3_000);
    server.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}
