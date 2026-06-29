import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("apps/commercial-api/database/migrations");
const files = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
const sql = (await Promise.all(files.map((name) => readFile(path.join(directory, name), "utf8")))).join("\n");

const requirements = [
  ['table User', 'CREATE TABLE "User"'],
  ['table Organization', 'CREATE TABLE "Organization"'],
  ['table Membership', 'CREATE TABLE "Membership"'],
  ['table Session', 'CREATE TABLE "Session"'],
  ['table License', 'CREATE TABLE "License"'],
  ['table LicenseActivation', 'CREATE TABLE "LicenseActivation"'],
  ['table Release', 'CREATE TABLE "Release"'],
  ['table SupportTicket', 'CREATE TABLE "SupportTicket"'],
  ['table TicketMessage', 'CREATE TABLE "TicketMessage"'],
  ['table Lead', 'CREATE TABLE "Lead"'],
  ['table AuditEvent', 'CREATE TABLE "AuditEvent"'],
  ['table StripeEvent', 'CREATE TABLE "StripeEvent"'],
  ['organization subscriptionPlan', '"subscriptionPlan"'],
  ['organization subscriptionCurrentPeriodEnd', '"subscriptionCurrentPeriodEnd"'],
  ['license activationKeyEncrypted', '"activationKeyEncrypted"'],
  ['license source', '"source"'],
  ['license sourceReference', '"sourceReference"'],
  ['Stripe event processedAt', '"processedAt"'],
  ['Stripe event lastError', '"lastError"'],
];

const missing = requirements.filter(([, fragment]) => !sql.includes(fragment));
if (missing.length) {
  console.error("Database contract validation failed:\n- " + missing.map(([name]) => name).join("\n- "));
  process.exit(1);
}

const duplicateNames = files.filter((name, index) => files.indexOf(name) !== index);
if (duplicateNames.length) {
  console.error("Duplicate migration names: " + duplicateNames.join(", "));
  process.exit(1);
}

console.log(`Validated ${files.length} SQL migrations and ${requirements.length} required schema contracts.`);
