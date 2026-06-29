import { generateKeyPairSync, randomBytes } from "node:crypto";

function generateEd25519Pair(prefix) {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
  const publicPem = publicKey.export({ type: "spki", format: "pem" });

  console.log(`${prefix}_PRIVATE_KEY=${JSON.stringify(privatePem)}`);
  console.log(`${prefix}_PUBLIC_KEY=${JSON.stringify(publicPem)}`);
}

generateEd25519Pair("LICENSE");
generateEd25519Pair("RELEASE");
console.log("PASSWORD_PEPPER=" + randomBytes(48).toString("hex"));
console.log("LICENSE_KEY_ENCRYPTION_KEY=" + randomBytes(32).toString("hex"));
console.log("BOOTSTRAP_LICENSE_KEY=sw_live_" + randomBytes(36).toString("base64url"));
console.error(
  "Store private signing keys and the password pepper in a production secret manager. Do not commit or copy private keys into customer installations.",
);
