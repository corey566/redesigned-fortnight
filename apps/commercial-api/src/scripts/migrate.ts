import "dotenv/config";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");

const pool = new Pool({ connectionString });
const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../database/migrations",
);

async function main() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_commercial_migrations" (
        "name" TEXT PRIMARY KEY,
        "sha256" TEXT NOT NULL,
        "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const files = (await fs.readdir(migrationsDir))
      .filter((name) => name.endsWith(".sql"))
      .sort();

    for (const name of files) {
      const sql = await fs.readFile(path.join(migrationsDir, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const existing = await client.query<{ sha256: string }>(
        `SELECT sha256 FROM "_commercial_migrations" WHERE name = $1`,
        [name],
      );

      if (existing.rows[0]) {
        if (existing.rows[0].sha256 !== checksum) {
          throw new Error(`Migration ${name} was modified after it was applied.`);
        }
        console.log(`Already applied: ${name}`);
        continue;
      }

      console.log(`Applying: ${name}`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO "_commercial_migrations" (name, sha256) VALUES ($1,$2)`,
          [name, checksum],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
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
