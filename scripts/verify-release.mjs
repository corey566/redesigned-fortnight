import { createHash, createPublicKey, verify } from "node:crypto";
import { readFile } from "node:fs/promises";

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

const [artifactPath, manifestPath] = process.argv.slice(2);
if (!artifactPath || !manifestPath) {
  console.error("Usage: node scripts/verify-release.mjs <artifact> <manifest>");
  process.exit(1);
}

const publicKeyRaw = process.env.RELEASE_PUBLIC_KEY ?? process.env.LICENSE_PUBLIC_KEY;
if (!publicKeyRaw) throw new Error("RELEASE_PUBLIC_KEY or LICENSE_PUBLIC_KEY is required.");

const artifact = await readFile(artifactPath);
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const actualHash = createHash("sha256").update(artifact).digest("hex");
if (actualHash !== manifest.sha256) throw new Error("Artifact SHA-256 does not match manifest.");

const { signature, ...unsigned } = manifest;
const key = createPublicKey(publicKeyRaw.replace(/\\n/g, "\n"));
const valid = verify(
  null,
  Buffer.from(canonicalize(unsigned)),
  key,
  Buffer.from(signature, "base64"),
);
if (!valid) throw new Error("Release signature is invalid.");
console.log("Release signature and checksum are valid.");
