import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { z } from 'zod';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const execFileAsync = promisify(execFile);
const env = z.object({
  CONTROL_PLANE_URL: z.string().url(),
  SERVER_ID: z.string().uuid(),
  AGENT_TOKEN: z.string().min(20),
  COMMAND_SECRET: z.string().min(32),
  MANAGED_ROOT: z.string().default('/opt/seo-sites'),
  POLL_MS: z.coerce.number().min(1000).default(5000),
  PROXY_IMAGE: z.string().default('lucaslorentz/caddy-docker-proxy:2.12.1-alpine'),
}).parse(process.env);

const headers = { 'content-type': 'application/json', 'x-agent-token': env.AGENT_TOKEN };
const rootPath = path.resolve(env.MANAGED_ROOT);

function safeDir(relative: string) {
  const normalized = relative || '.';
  if (path.isAbsolute(normalized) || normalized.split(/[\\/]+/).includes('..')) throw new Error('Unsafe relative path');
  const resolved = path.resolve(rootPath, normalized);
  if (resolved !== rootPath && !resolved.startsWith(`${rootPath}${path.sep}`)) throw new Error('Path escapes managed root');
  return resolved;
}

function safeChild(base: string, relative: string) {
  if (!relative || path.isAbsolute(relative) || relative.split(/[\\/]+/).includes('..')) throw new Error('Unsafe file path');
  const resolved = path.resolve(base, relative);
  if (!resolved.startsWith(`${path.resolve(base)}${path.sep}`)) throw new Error('File path escapes deployment directory');
  return resolved;
}

function verifyCommand(cmd: any) {
  const signed = String(cmd?.payload?._signed || '');
  const expected = createHmac('sha256', env.COMMAND_SECRET).update(signed).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(cmd?.signature || ''));
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error('Invalid command signature');
  const envelope = JSON.parse(signed);
  if (envelope.serverId !== env.SERVER_ID || envelope.type !== cmd.type) throw new Error('Signed command target mismatch');
  if (!Number.isFinite(Date.parse(envelope.expiresAt)) || Date.parse(envelope.expiresAt) < Date.now()) throw new Error('Signed command expired');
  const actualPayload = { ...(cmd.payload || {}) };
  delete actualPayload._signed;
  if (JSON.stringify(envelope.payload) !== JSON.stringify(actualPayload)) throw new Error('Command payload differs from signed envelope');
}

async function executeDocker(args: string[], cwd = rootPath, timeout = 15 * 60 * 1000) {
  const { stdout, stderr } = await execFileAsync('docker', args, { cwd, timeout, maxBuffer: 10 * 1024 * 1024 });
  return { stdout, stderr };
}

async function dockerCompose(args: string[], cwd: string, timeout = 15 * 60 * 1000) {
  return executeDocker(['compose', ...args], cwd, timeout);
}

async function ensureNoSymlink(target: string) {
  try {
    const stat = await fs.lstat(target);
    if (stat.isSymbolicLink()) throw new Error(`Refusing symlink path: ${target}`);
  } catch (error: any) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

async function ensureNetwork(networkName = 'seo_proxy') {
  try {
    await executeDocker(['network', 'inspect', networkName], rootPath, 30000);
  } catch {
    await executeDocker(['network', 'create', networkName], rootPath, 30000);
  }
  return networkName;
}

function isPrivateAddress(address: string) {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19));
  }
  if (isIP(address) === 6) {
    const value = address.toLowerCase();
    return value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') ||
      /^fe[89ab]/.test(value) || value.startsWith('::ffff:127.') || value.startsWith('::ffff:10.') ||
      value.startsWith('::ffff:192.168.') || /^::ffff:172\.(1[6-9]|2\d|3[01])\./.test(value);
  }
  return true;
}

async function assertPublicHttpUrl(url: string) {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only HTTP and HTTPS health URLs are allowed');
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private health-check targets are not allowed');
  }
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => isPrivateAddress(record.address))) {
    throw new Error('Private or reserved health-check targets are not allowed');
  }
  return parsed.toString();
}

async function fetchPublicHealth(url: string) {
  let current = url;
  for (let redirects = 0; redirects <= 5; redirects += 1) {
    current = await assertPublicHttpUrl(current);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(current, { redirect: 'manual', signal: controller.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location) throw new Error('Health-check redirect is missing a Location header');
        current = new URL(location, current).toString();
        continue;
      }
      return { ok: response.ok, status: response.status, url: response.url || current };
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error('Health check exceeded the redirect limit');
}

async function verifyHttp(url: string, attempts = 12) {
  if (!url) return null;
  let lastError = 'Health check did not run';
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchPublicHealth(url);
      if (response.ok) return response;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error(`Public health check failed: ${lastError}`);
}

function parseComposePs(stdout: string): any[] {
  const trimmed = stdout.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return trimmed.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
  }
}

async function verifyComposeHealthy(cwd: string, attempts = 30) {
  let last: any[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const result = await dockerCompose(['ps', '--format', 'json'], cwd, 60000);
    last = parseComposePs(result.stdout);
    if (last.length) {
      const failed = last.filter((row) => ['exited', 'dead', 'removing'].includes(String(row.State || row.state || '').toLowerCase()));
      if (failed.length) throw new Error(`Container stopped during startup: ${failed.map((row) => row.Service || row.Name).join(', ')}`);
      const allRunning = last.every((row) => ['running', 'created'].includes(String(row.State || row.state || '').toLowerCase()));
      const healthReady = last.every((row) => {
        const health = String(row.Health || row.health || '').toLowerCase();
        return !health || health === 'healthy';
      });
      if (allRunning && healthReady) return { ok: true, containers: last };
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new Error(`Containers did not become healthy: ${JSON.stringify(last).slice(0, 2000)}`);
}

async function provisionReverseProxy(payload: any) {
  const networkName = String(payload.networkName || 'seo_proxy');
  await ensureNetwork(networkName);
  const directory = safeDir('.platform/reverse-proxy');
  await fs.mkdir(directory, { recursive: true });
  const compose = `services:\n  caddy:\n    image: ${env.PROXY_IMAGE}\n    restart: unless-stopped\n    ports:\n      - \"80:80\"\n      - \"443:443\"\n    environment:\n      CADDY_INGRESS_NETWORKS: ${networkName}\n    networks:\n      - ${networkName}\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock:ro\n      - caddy_data:/data\n      - caddy_config:/config\nnetworks:\n  ${networkName}:\n    external: true\nvolumes:\n  caddy_data:\n  caddy_config:\n`;
  await fs.writeFile(path.join(directory, 'docker-compose.yml'), compose, { mode: 0o600 });
  const result = await dockerCompose(['up', '-d', '--remove-orphans'], directory);
  const health = await verifyComposeHealthy(directory);
  return { directory, image: env.PROXY_IMAGE, networkName, result, health };
}

async function applyDeployment(payload: any) {
  const target = safeDir(String(payload.directory || ''));
  const files = Array.isArray(payload.files) ? payload.files : [];
  if (!files.length || files.length > 500) throw new Error('Deployment must contain 1-500 files');
  const staging = safeDir(`.staging/${String(payload.deploymentId || Date.now())}-${Date.now()}`);
  await fs.rm(staging, { recursive: true, force: true });
  await fs.mkdir(staging, { recursive: true });
  let total = 0;
  for (const file of files) {
    const destination = safeChild(staging, String(file.path || ''));
    const buffer = Buffer.from(String(file.contentBase64 || ''), 'base64');
    total += buffer.length;
    if (total > 10 * 1024 * 1024) throw new Error('Deployment payload exceeds 10 MB');
    const expected = String(file.sha256 || '');
    const actual = createHash('sha256').update(buffer).digest('hex');
    if (!expected || actual !== expected) throw new Error(`File checksum mismatch: ${file.path}`);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await ensureNoSymlink(destination);
    await fs.writeFile(destination, buffer, { mode: Number(file.mode || 0o644) });
  }
  const composeFile = path.join(staging, 'docker-compose.yml');
  await fs.access(composeFile);
  await ensureNetwork('seo_proxy');
  const previous = safeDir(`.snapshots/${String(payload.deploymentId || 'deployment')}/automatic-${Date.now()}`);
  let hadPrevious = false;
  try {
    await fs.access(target);
    hadPrevious = true;
    try { await dockerCompose(['down'], target, 5 * 60 * 1000); } catch { /* invalid or first-generation compose */ }
    await fs.mkdir(path.dirname(previous), { recursive: true });
    await fs.cp(target, previous, { recursive: true, force: true });
    await fs.rm(target, { recursive: true, force: true });
  } catch { /* target absent */ }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.rename(staging, target);
  const compose = await dockerCompose(['up', '-d', '--remove-orphans'], target);
  try {
    const localHealth = await verifyComposeHealthy(target);
    let publicHealth: unknown = null;
    let publicHealthWarning: string | null = null;
    if (payload.healthUrl) {
      try { publicHealth = await verifyHttp(String(payload.healthUrl)); }
      catch (error) {
        publicHealthWarning = error instanceof Error ? error.message : String(error);
        if (payload.publicHealthRequired) throw error;
      }
    }
    return { directory: target, files: files.length, bytes: total, previousSnapshot: hadPrevious ? previous : null, compose, localHealth, publicHealth, publicHealthWarning };
  } catch (error) {
    try { await dockerCompose(['down'], target, 5 * 60 * 1000); } catch { /* best effort */ }
    if (hadPrevious) {
      await fs.rm(target, { recursive: true, force: true });
      await fs.cp(previous, target, { recursive: true, force: true });
      await dockerCompose(['up', '-d', '--remove-orphans'], target);
      await verifyComposeHealthy(target);
    }
    throw error;
  }
}

async function createSnapshot(payload: any) {
  const source = safeDir(String(payload.directory || ''));
  const destination = safeDir(String(payload.snapshotDirectory || ''));
  await fs.access(source);
  await fs.rm(destination, { recursive: true, force: true });
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.cp(source, destination, { recursive: true, force: true, filter: (src) => !src.includes(`${path.sep}.snapshots${path.sep}`) });
  return { source, destination };
}

async function restoreSnapshot(payload: any) {
  const target = safeDir(String(payload.directory || ''));
  const snapshot = safeDir(String(payload.snapshotDirectory || ''));
  await fs.access(snapshot);
  try { await dockerCompose(['down'], target, 5 * 60 * 1000); } catch { /* ignore */ }
  await fs.rm(target, { recursive: true, force: true });
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.cp(snapshot, target, { recursive: true, force: true });
  const compose = await dockerCompose(['up', '-d', '--remove-orphans'], target);
  const localHealth = await verifyComposeHealthy(target);
  let publicHealth: unknown = null;
  let publicHealthWarning: string | null = null;
  if (payload.healthUrl) {
    try { publicHealth = await verifyHttp(String(payload.healthUrl)); }
    catch (error) {
      publicHealthWarning = error instanceof Error ? error.message : String(error);
      if (payload.publicHealthRequired) throw error;
    }
  }
  return { restoredFrom: snapshot, target, compose, localHealth, publicHealth, publicHealthWarning };
}

async function removeDeployment(payload: any) {
  const target = safeDir(String(payload.directory || ''));
  try { await fs.access(target); } catch { return { removed: false, reason: 'Deployment directory was already absent' }; }
  try { await dockerCompose(['down'], target, 5 * 60 * 1000); } catch { /* retain files even if compose is invalid */ }
  const trash = safeDir(`.trash/${path.basename(target)}-${Date.now()}`);
  await fs.mkdir(path.dirname(trash), { recursive: true });
  await fs.rename(target, trash);
  return { removed: true, directory: target, retainedAt: trash };
}

async function run(cmd: any) {
  verifyCommand(cmd);
  const payload = cmd.payload || {};
  if (cmd.type === 'HEALTH_CHECK') return metrics();
  if (cmd.type === 'PROVISION_REVERSE_PROXY') return provisionReverseProxy(payload);
  if (cmd.type === 'VERIFY_HTTP') {
    const result = await verifyHttp(String(payload.url), 1);
    return result;
  }
  const dir = safeDir(String(payload.directory || '.'));
  if (cmd.type === 'READ_LOGS') return dockerCompose(['logs', '--tail', String(Math.min(Number(payload.lines || 200), 1000)), ...(payload.service ? [String(payload.service)] : [])], dir, 60000);
  if (cmd.type === 'APPLY_SITE_DEPLOYMENT') return applyDeployment(payload);
  if (cmd.type === 'CREATE_SITE_SNAPSHOT') return createSnapshot(payload);
  if (cmd.type === 'RESTORE_SITE_SNAPSHOT') return restoreSnapshot(payload);
  if (cmd.type === 'STOP_SITE_DEPLOYMENT') return removeDeployment(payload);
  const map: Record<string, string[]> = {
    DOCKER_COMPOSE_PULL: ['pull'],
    DOCKER_COMPOSE_UP: ['up', '-d', '--remove-orphans'],
    DOCKER_COMPOSE_RESTART: ['restart', ...(payload.service ? [String(payload.service)] : [])],
  };
  const args = map[cmd.type];
  if (!args) throw new Error(`Command not allowlisted: ${cmd.type}`);
  return dockerCompose(args, dir);
}

async function metrics() {
  const cpus = os.cpus();
  let docker: Record<string, unknown> = { available: false };
  try {
    const result = await executeDocker(['version', '--format', '{{json .Server}}'], rootPath, 30000);
    docker = { available: true, server: JSON.parse(result.stdout) };
  } catch (error) { docker = { available: false, error: error instanceof Error ? error.message : String(error) }; }
  return {
    hostname: os.hostname(), platform: os.platform(), release: os.release(), cpuCount: cpus.length,
    loadAverage: os.loadavg(), totalMemory: os.totalmem(), freeMemory: os.freemem(), uptime: os.uptime(),
    managedRoot: env.MANAGED_ROOT, docker,
  };
}

async function post(route: string, body: any) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${env.CONTROL_PLANE_URL.replace(/\/$/, '')}/api/v1${route}`, {
      method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal,
    });
    if (!response.ok) throw new Error(`${route}: ${response.status} ${await response.text()}`);
    return response.status === 204 ? null : response.json();
  } finally { clearTimeout(timeout); }
}

async function loop() {
  await fs.mkdir(rootPath, { recursive: true });
  await fs.mkdir(safeDir('.snapshots'), { recursive: true });
  await fs.mkdir(safeDir('.staging'), { recursive: true });
  await fs.mkdir(safeDir('.trash'), { recursive: true });
  for (;;) {
    try {
      await post(`/agent/${env.SERVER_ID}/heartbeat`, {
        metrics: await metrics(),
        capabilities: { dockerCompose: true, allowlistedCommands: true, deploymentSnapshots: true, atomicFileDeployment: true, reverseProxyProvisioning: true, localContainerHealth: true },
      });
      const cmd: any = await post(`/agent/${env.SERVER_ID}/commands/claim`, {});
      if (cmd) {
        try { await post(`/agent/${env.SERVER_ID}/commands/${cmd.id}/complete`, { ok: true, result: await run(cmd) }); }
        catch (error) { await post(`/agent/${env.SERVER_ID}/commands/${cmd.id}/complete`, { ok: false, error: error instanceof Error ? error.message : String(error) }); }
      }
    } catch (error) { console.error(new Date().toISOString(), error); }
    await new Promise((resolve) => setTimeout(resolve, env.POLL_MS));
  }
}

loop().catch((error) => {
  console.error('Remote agent stopped', error);
  process.exit(1);
});
