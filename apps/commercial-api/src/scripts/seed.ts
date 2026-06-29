import "dotenv/config";
import argon2 from "argon2";
import pg from "pg";
import { encryptSecret, sha256 } from "../common/crypto.js";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString });

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const organizationName = process.env.BOOTSTRAP_ORGANIZATION_NAME ?? "SearchWeave";
  const organizationSlug = process.env.BOOTSTRAP_ORGANIZATION_SLUG ?? "searchweave";

  if (!email || !password) {
    console.log(
      "Skipping bootstrap seed because BOOTSTRAP_ADMIN_EMAIL or BOOTSTRAP_ADMIN_PASSWORD is missing.",
    );
    return;
  }
  if (password.length < 14) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain at least 14 characters.");
  }

  const passwordHash = await argon2.hash(
    `${password}${process.env.PASSWORD_PEPPER ?? ""}`,
    { type: argon2.argon2id },
  );

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const organizationResult = await client.query<{
      id: string;
      name: string;
      slug: string;
    }>(
      `INSERT INTO "Organization" (name,slug,"updatedAt")
       VALUES ($1,$2,CURRENT_TIMESTAMP)
       ON CONFLICT (slug)
       DO UPDATE SET name = EXCLUDED.name, "updatedAt" = CURRENT_TIMESTAMP
       RETURNING id,name,slug`,
      [organizationName, organizationSlug],
    );
    const organization = organizationResult.rows[0];

    const userResult = await client.query<{ id: string; email: string }>(
      `INSERT INTO "User"
         (email,"passwordHash","displayName","isPlatformAdmin","updatedAt")
       VALUES ($1,$2,$3,true,CURRENT_TIMESTAMP)
       ON CONFLICT (email)
       DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         "displayName" = EXCLUDED."displayName",
         "isPlatformAdmin" = true,
         "updatedAt" = CURRENT_TIMESTAMP
       RETURNING id,email`,
      [email, passwordHash, process.env.BOOTSTRAP_ADMIN_NAME ?? "Platform Administrator"],
    );
    const user = userResult.rows[0];

    await client.query(
      `INSERT INTO "Membership"
         ("userId","organizationId",role,"updatedAt")
       VALUES ($1,$2,'OWNER',CURRENT_TIMESTAMP)
       ON CONFLICT ("userId","organizationId")
       DO UPDATE SET role = 'OWNER', "updatedAt" = CURRENT_TIMESTAMP`,
      [user.id, organization.id],
    );

    const bootstrapLicenseKey = process.env.BOOTSTRAP_LICENSE_KEY?.trim();
    if (bootstrapLicenseKey) {
      const activeLicense = await client.query(
        `SELECT id FROM "License"
         WHERE "organizationId" = $1 AND status = 'ACTIVE' AND source = 'BOOTSTRAP'
         LIMIT 1`,
        [organization.id],
      );

      if (!activeLicense.rows[0]) {
        await client.query(
          `INSERT INTO "License"
             ("organizationId","activationKeyHash","activationKeyEncrypted",edition,status,
              "featureKeys",limits,"maximumActivations","offlineGraceDays",notes,
              source,"sourceReference","updatedAt")
           VALUES ($1,$2,$3,'enterprise','ACTIVE',ARRAY['*']::text[],$4::jsonb,
                   10,14,'Bootstrap administrator license.','BOOTSTRAP',$5,CURRENT_TIMESTAMP)`,
          [
            organization.id,
            sha256(bootstrapLicenseKey),
            encryptSecret(bootstrapLicenseKey),
            JSON.stringify({
              workspaces: 100,
              users: 100,
              domains: 1000,
              servers: 100,
              nicheSites: 5000,
            }),
            `bootstrap:${organization.id}`,
          ],
        );
      }
    }

    await client.query("COMMIT");
    console.log(`Seeded administrator ${email} in organization ${organization.slug}.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
