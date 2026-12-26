import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, open, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { today } from "../../lib/today.js";
import { captureSignalement } from "../observability/signalements.service.js";

const KEPT = 30;
/** Shorter than the hour between two attempts. */
const TIMEOUT_MS = 30 * 60 * 1000;

const fileOfTheDay = (kind: string, extension: string) =>
  path.join(
    process.env.BACKUP_DIR!,
    `finea-${kind}-${today().toISOString().slice(0, 10)}.${extension}`
  );
const databaseFile = () => fileOfTheDay("base", "dump");

/** Under a temporary name until it is complete (027 FR-002). */
async function writeOutput(
  file: string,
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env
) {
  const partial = `${file}.${process.pid}.partiel`;
  const output = await open(partial, "w", 0o600);
  try {
    const child = spawn(command, args, {
      env,
      stdio: ["ignore", output.fd, "pipe"],
      timeout: TIMEOUT_MS
    });
    let errors = "";
    child.stderr!.on("data", (chunk) => (errors += chunk));
    const [code] = await once(child, "close");
    if (code !== 0) throw new Error(`${command} (${code}): ${errors.slice(0, 1000)}`);
    await output.sync();
    await rename(partial, file);
  } finally {
    await output.close();
    await rm(partial, { force: true });
  }
}

/** Copies the database, and the source code where there is one, into BACKUP_DIR. */
export async function backUp(): Promise<string> {
  const directory = process.env.BACKUP_DIR;
  if (!directory) throw new Error("BACKUP_DIR is not set");
  await mkdir(directory, { recursive: true, mode: 0o700 });

  const url = new URL(process.env.DATABASE_URL!);
  const [command, ...args] = (process.env.BACKUP_COMMAND || "pg_dump").split(" ");
  const file = databaseFile();
  // Not on the command line, where any user of the machine could read the password (FR-006).
  await writeOutput(file, command, [...args, "--format=custom"], {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1)
  });
  // The production image holds no sources.
  if (existsSync("../specs")) {
    const excluded = ["node_modules", "dist", ".env"].map((name) => `--exclude=${name}`);
    await writeOutput(fileOfTheDay("code", "tar.gz"), "tar", ["-cz", ...excluded, "-C", "..", "."]);
  }

  for (const kind of ["base", "code"]) {
    const copies = (await readdir(directory))
      .filter((name) =>
        new RegExp(`^finea-${kind}-\\d{4}-\\d\\d-\\d\\d\\.(dump|tar\\.gz)$`).test(name)
      )
      .sort();
    for (const name of copies.slice(0, -KEPT)) await rm(path.join(directory, name));
  }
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
