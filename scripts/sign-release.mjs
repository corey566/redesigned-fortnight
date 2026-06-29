import { createHash, createPrivateKey, sign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function canonicalize(value) {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? "null" : encoded;
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  }
  const record = value;
  return `{${Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
    .join(",")}}`;
}

const [artifactPath, version, channel = "stable", artifactUrl] = process.argv.slice(2);
if (!artifactPath || !version || !artifactUrl) {
  console.error("Usage: node scripts/sign-release.mjs <artifact> <version> [channel] <artifact-url>");
  process.exit(1);
}

const privateKeyRaw = process.env.RELEASE_PRIVATE_KEY ?? process.env.LICENSE_PRIVATE_KEY;
if (!privateKeyRaw) throw new Error("RELEASE_PRIVATE_KEY or LICENSE_PRIVATE_KEY is required.");

const artifact = await readFile(artifactPath);
const unsigned = {
  product: "SearchWeave",
  version,
  channel,
  publishedAt: new Date().toISOString(),
  artifactUrl,
  sha256: createHash("sha256").update(artifact).digest("hex"),
  notes: process.env.RELEASE_NOTES ?? `SearchWeave ${version}`,
};

const key = createPrivateKey(privateKeyRaw.replace(/\\n/g, "\n"));
const signature = sign(null, Buffer.from(canonicalize(unsigned)), key).toString("base64");
const manifest = { ...unsigned, signature };
const output = `${artifactPath}.manifest.json`;
await writeFile(output, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Signed manifest: ${path.resolve(output)}`);
