import { readdir } from "node:fs/promises";
import pg from "pg";
import { backUpBeforeUpgrade } from "./backups.service.js";

/** The last migration applied, if others are waiting and the database can still be trusted. */
async function versionToCopy(migrations: string[]): Promise<string | null> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows: tables } = await client.query<{ name: string | null }>(
      "SELECT to_regclass('public._prisma_migrations') AS name"
    );
    if (!tables[0].name) return null; // A new installation: nothing to lose.
    const { rows } = await client.query<{ name: string; finished: boolean }>(
      `SELECT migration_name AS name, finished_at IS NOT NULL AS finished
       FROM _prisma_migrations WHERE rolled_back_at IS NULL ORDER BY migration_name`
    );
    // One failed: Docker tries again and again, and copies of a damaged database would push the
    // good one out. Prisma then refuses to go on by itself.
    if (rows.some(({ finished }) => !finished)) return null;
    const applied = new Set(rows.map(({ name }) => name));
    if (migrations.every((name) => applied.has(name))) return null;
    return rows.at(-1)?.name.split("_")[0] ?? "0";
  } finally {
    await client.end();
  }
}

/**
 * Copies the database if this version is about to change it (046 FR-001). Resolves to the copy, or
 * to null when none is needed; rejects when the upgrade must not go on (FR-002).
 */
export async function backUpIfMigrating(directory = "prisma/migrations"): Promise<string | null> {
  const entries = await readdir(directory, { withFileTypes: true });
  const migrations = entries.filter((entry) => entry.isDirectory()).map(({ name }) => name);
  const version = await versionToCopy(migrations);
  if (version === null) return null;
  if (!process.env.BACKUP_DIR && process.env.NODE_ENV !== "production") return null;
  try {
    if (!process.env.BACKUP_DIR) throw new Error("BACKUP_DIR is not set");
    return await backUpBeforeUpgrade(version);
  } catch (err) {
    if (process.env.UPGRADE_WITHOUT_BACKUP !== "true") throw err;
    console.error("No copy could be made, going on without one (UPGRADE_WITHOUT_BACKUP):", err);
    return null;
  }
}
