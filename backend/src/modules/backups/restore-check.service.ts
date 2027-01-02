import { existsSync } from "node:fs";
import { readFile, statfs } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { captureFailure, captureSignalement } from "../observability/signalements.service.js";
import { contentsFile, isBackupLate, latestCopy, postgresCommand } from "./backups.service.js";
import { feedCopy, readCopy, writeOutput } from "./commands.js";
import { contentsOf, differences, type Contents } from "./contents.js";

/** Not 7: this is only looked at once an hour (046 FR-006). */
const EVERY_MS = 6 * 24 * 60 * 60 * 1000;

export interface RestoreCheck {
  date: string;
  /** The name of its file. */
  copy: string;
  ok: boolean;
  reason?: string;
}

const resultFile = () => path.join(process.env.BACKUP_DIR!, "finea-essai.json");

/** A result that could not be written, on a full disk for example: the check is not due again. */
let unsaved: RestoreCheck | null = null;

async function lastCheck(): Promise<RestoreCheck | null> {
  const saved = existsSync(resultFile())
    ? (JSON.parse(await readFile(resultFile(), "utf8")) as RestoreCheck)
    : null;
  return unsaved && (!saved || saved.date < unsaved.date) ? unsaved : saved;
}

/** Nothing was checked: it says nothing about the copy. */
class NotChecked extends Error {}

/** Restores a copy into a database of its own, compares, then drops it. */
async function restoreAndCompare(file: string) {
  if (!existsSync(contentsFile(file))) {
    throw new NotChecked("No .json file next to this copy: nothing to compare it with");
  }
  const expected = JSON.parse(await readCopy(contentsFile(file))) as Contents;
  const url = new URL(process.env.DATABASE_URL!);
  const name = `${url.pathname.slice(1)}_essai`;
  const server = new pg.Client({ connectionString: url.href });
  await server.connect();
  try {
    // They share one database. Freed with the connection.
    const { rows: locks } = await server.query<{ free: boolean }>(
      "SELECT pg_try_advisory_lock(hashtext('restore_check')) AS free"
    );
    if (!locks[0].free) throw new NotChecked("Another check is running: try again once it is over");
    const { rows } = await server.query<{ size: string }>(
      "SELECT pg_database_size(current_database()) AS size"
    );
    // A full disk would stop the real database.
    const disk = await statfs(process.env.BACKUP_DIR!);
    if (disk.bavail * disk.bsize < 2 * Number(rows[0].size)) {
      throw new Error("Not enough free space to restore a copy");
    }
    const drop = `DROP DATABASE IF EXISTS ${server.escapeIdentifier(name)} WITH (FORCE)`;
    await server.query(drop);
    try {
      await server.query(`CREATE DATABASE ${server.escapeIdentifier(name)} TEMPLATE template0`);
      const args = ["--no-owner", "--exit-on-error", `--dbname=${name}`];
      await feedCopy(file, postgresCommand(process.env.RESTORE_COMMAND, "pg_restore", args));

      url.pathname = name;
      const restored = new pg.Client({ connectionString: url.href });
      await restored.connect();
      try {
        const wrong = differences(expected, await contentsOf(restored));
        if (wrong.length > 0) throw new Error(`Not the same once restored: ${wrong.join(", ")}`);
      } finally {
        await restored.end();
      }
    } finally {
      await server.query(drop);
    }
  } finally {
    await server.end();
  }
}

/**
 * A failure is the answer. Only the latest copy tells whether the copies can be relied on: its result
 * is kept, and the operator hears about its failure (FR-009).
 */
export async function checkRestore(file: string): Promise<RestoreCheck> {
  const check: RestoreCheck = {
    date: new Date().toISOString(),
    copy: path.basename(file),
    ok: true
  };
  // Now: another copy may be made meanwhile.
  const latest = await latestCopy();
  try {
    await restoreAndCompare(file);
  } catch (err) {
    check.ok = false;
    check.reason = err instanceof Error ? err.message : String(err);
    if (err instanceof NotChecked) return check;
  }
  if (!latest || path.resolve(latest.file) !== path.resolve(file)) return check;
  if (!check.ok) {
    await captureSignalement({
      severity: "erreur",
      operation: `backup.check ${check.copy}`,
      detail: check.reason!,
      errorType: "BackupError"
    });
  }
  try {
    await writeOutput(resultFile(), JSON.stringify(check, null, 2));
    unsaved = null;
  } catch (err) {
    unsaved = check;
    await captureFailure("backup.check.result", err);
  }
  return check;
}

/** Called every hour: once a week, or on the next copy after a failure. */
export async function checkRestoreWeekly(): Promise<void> {
  if (!process.env.BACKUP_DIR) return;
  const latest = await latestCopy();
  // One made by an older version says nothing of what it holds: the next one will.
  if (!latest || !existsSync(contentsFile(latest.file))) return;
  const last = await lastCheck();
  const isDue =
    !last ||
    Date.now() - Date.parse(last.date) >= EVERY_MS ||
    (!last.ok && last.copy !== path.basename(latest.file));
  if (isDue) await checkRestore(latest.file);
}

/** For the monitoring service: whether the copies can be relied on (FR-012). */
export async function backupsAreFine(): Promise<boolean> {
  if (!process.env.BACKUP_DIR) return process.env.NODE_ENV !== "production";
  return !(await isBackupLate()) && (await lastCheck())?.ok !== false;
}
