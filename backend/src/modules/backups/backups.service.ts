import { existsSync } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { today } from "../../lib/today.js";
import { captureSignalement } from "../observability/signalements.service.js";
import { writeOutput, type Command } from "./commands.js";
import { contentsOf } from "./contents.js";

const KEPT = { base: 30, code: 30, avant: 5 };
/** A copy a day, an hour to try again, and some margin (046 FR-011). */
const LATE_MS = 36 * 60 * 60 * 1000;
/** `finea-base-<day>`, or `finea-avant-<last migration>-<day>-<time>`, encrypted or not. */
const COPY = /^finea-(base|avant-\d+)-\d{4}-\d\d-\d\d(-\d{6})?\.dump(\.enc)?$/;

const encrypted = () => Boolean(process.env.BACKUP_KEY);
const fileNamed = (name: string) => path.join(process.env.BACKUP_DIR!, name);
const day = () => today().toISOString().slice(0, 10);
const databaseFile = () => fileNamed(`finea-base-${day()}.dump${encrypted() ? ".enc" : ""}`);
/** What the copy must hold once restored, next to it. */
export const contentsFile = (copy: string) => copy.replace(/\.dump(?=(\.enc)?$)/, ".json");

/** A command of PostgreSQL. The password is not in it, where any user of the machine could read it. */
export function postgresCommand(
  setting: string | undefined,
  name: string,
  args: string[]
): Command {
  const url = new URL(process.env.DATABASE_URL!);
  const [command, ...first] = (setting || name).split(" ");
  return {
    command,
    args: [...first, ...args],
    env: {
      ...process.env,
      PGHOST: url.hostname,
      PGPORT: url.port || "5432",
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: url.pathname.slice(1)
    }
  };
}

async function copyDatabase(file: string) {
  await mkdir(process.env.BACKUP_DIR!, { recursive: true, mode: 0o700 });
  // Under this name until the copy is there: if it fails, the one it replaces keeps its own contents.
  const contents = `${contentsFile(file)}.partiel`;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Shared with pg_dump: what a member records meanwhile is in neither (046 FR-008).
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rows } = await client.query<{ id: string }>("SELECT pg_export_snapshot() AS id");
    await writeOutput(contents, JSON.stringify(await contentsOf(client)), encrypted());
    const dump = ["--format=custom", `--snapshot=${rows[0].id}`];
    await writeOutput(
      file,
      postgresCommand(process.env.BACKUP_COMMAND, "pg_dump", dump),
      encrypted()
    );
    await rename(contents, contentsFile(file));
  } finally {
    await rm(contents, { force: true });
    await client.end();
  }
}

/** Removes the oldest copies of a kind. Only called once a new one is complete. */
async function prune(kind: keyof typeof KEPT) {
  const pattern = new RegExp(
    `^finea-${kind}-.*?(\\d{4}-\\d\\d-\\d\\d(-\\d{6})?)\\.(dump|tar\\.gz)`
  );
  const copies = (await readdir(process.env.BACKUP_DIR!))
    .flatMap((name) => {
      const date = pattern.exec(name)?.[1];
      return date && !name.endsWith(".partiel") ? [{ name, date }] : [];
    })
    // By date: after going back to an older version, its copies are not the oldest ones.
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const { name } of copies.slice(0, -KEPT[kind])) {
    await rm(fileNamed(name));
    if (kind !== "code") await rm(contentsFile(fileNamed(name)), { force: true });
  }
}

/** Copies the database, and the source code where there is one, into BACKUP_DIR. */
export async function backUp(): Promise<string> {
  if (!process.env.BACKUP_DIR) throw new Error("BACKUP_DIR is not set");
  const file = databaseFile();
  await copyDatabase(file);
  // The production image holds no sources.
  if (existsSync("../specs")) {
    const excluded = ["node_modules", "dist", ".env"].map((name) => `--exclude=${name}`);
    await writeOutput(fileNamed(`finea-code-${day()}.tar.gz`), {
      command: "tar",
      args: ["-cz", ...excluded, "-C", "..", "."]
    });
  }
  await prune("base");
  await prune("code");
  return file;
}

/** Just before a migration, apart from the daily copies. `version` is the last migration applied. */
export async function backUpBeforeUpgrade(version: string): Promise<string> {
  // In the server's time zone, like the day.
  const time = new Date().toTimeString().slice(0, 8).replaceAll(":", "");
  const file = fileNamed(
    `finea-avant-${version}-${day()}-${time}.dump${encrypted() ? ".enc" : ""}`
  );
  await copyDatabase(file);
  await prune("avant");
  return file;
}

/** Called every hour: does nothing once the copy of the day is there. */
export async function backUpDaily(): Promise<void> {
  if (!process.env.BACKUP_DIR || existsSync(databaseFile())) return;
  try {
    await backUp();
  } catch (err) {
    await captureSignalement({
      severity: "erreur",
      operation: "backup",
      detail: String(err),
      errorType: "BackupError"
    });
  }
}

/** The latest copy, of either kind. */
export async function latestCopy(): Promise<{ file: string; madeAt: number } | null> {
  const names = (await readdir(process.env.BACKUP_DIR!)).filter((name) => COPY.test(name));
  const copies = await Promise.all(
    names.map(async (name) => {
      const file = fileNamed(name);
      return { file, madeAt: (await stat(file)).mtimeMs };
    })
  );
  return copies.sort((a, b) => b.madeAt - a.madeAt)[0] ?? null;
}

export async function isBackupLate(): Promise<boolean> {
  const latest = await latestCopy();
  return !latest || Date.now() - latest.madeAt > LATE_MS;
}

/** Whatever the reason, including a copy that was never tried (046 FR-011). */
export async function reportLateBackup(): Promise<void> {
  if (!process.env.BACKUP_DIR || !(await isBackupLate())) return;
  await captureSignalement({
    severity: "erreur",
    operation: "backup.late",
    detail: "The latest copy of the database is more than 36 hours old",
    errorType: "BackupError"
  });
}
