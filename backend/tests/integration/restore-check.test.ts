import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import pg from "pg";
import { prisma } from "../../src/lib/prisma.js";
import {
  backupsAreFine,
  checkRestore,
  checkRestoreWeekly
} from "../../src/modules/backups/restore-check.service.js";
import { resetDb } from "../helpers.js";

const disk = vi.hoisted(() => ({ free: 1e12 }));
vi.mock("node:fs/promises", async (original) => ({
  ...(await original<typeof import("node:fs/promises")>()),
  statfs: async () => ({ bavail: disk.free, bsize: 1 })
}));

/** Stands for pg_restore, which may only live in a container: here a copy is made of SQL. */
const RESTORE = `
import { createRequire } from "node:module";
import { text } from "node:stream/consumers";
const pg = createRequire(process.cwd() + "/")("pg");
const client = new pg.Client({
  database: process.argv.find((arg) => arg.startsWith("--dbname=")).slice(9)
});
await client.connect();
try {
  await client.query(await text(process.stdin));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
await client.end();
`;
const SQL = `CREATE TABLE transactions ("foyerId" text, type text, "amountCents" int);
  INSERT INTO transactions VALUES ('f', 'expense', 1250), ('f', 'expense', 5)`;
const CONTENTS = { rows: { transactions: 2 }, totals: { "f expense": "1255" } };

describe("Restore check (046)", () => {
  let directory: string;
  const save = async (day: string, sql = SQL) => {
    const file = path.join(directory, `finea-base-${day}.dump`);
    await writeFile(file, sql);
    await writeFile(file.replace(".dump", ".json"), JSON.stringify(CONTENTS));
    return file;
  };
  const result = async () =>
    JSON.parse(await readFile(path.join(directory, "finea-essai.json"), "utf8"));
  const leftovers = () =>
    prisma.$queryRaw`SELECT datname FROM pg_database
      WHERE datname = current_database() || '_essai'`;

  beforeEach(async () => {
    await resetDb();
    disk.free = 1e12;
    directory = await mkdtemp(path.join(tmpdir(), "finea-"));
    await writeFile(path.join(directory, "restore.mjs"), RESTORE);
    vi.stubEnv("BACKUP_DIR", directory);
    vi.stubEnv("BACKUP_KEY", "");
    vi.stubEnv("RESTORE_COMMAND", `node ${path.join(directory, "restore.mjs")}`);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true });
  });

  it("restores the copy apart, compares, and leaves nothing", async () => {
    await prisma.user.create({ data: { email: "real@example.com" } });
    const [{ name }] = await prisma.$queryRaw<
      { name: string }[]
    >`SELECT current_database() || '_essai' AS name`;
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`); // An interrupted check left it.

    expect(await checkRestore(await save("2026-12-25"))).toMatchObject({
      ok: true,
      copy: "finea-base-2026-12-25.dump"
    });
    expect(await leftovers()).toEqual([]);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.signalement.count()).toBe(0);
  });

  it.each([
    ["a lost row", SQL.replace(", ('f', 'expense', 5)", ""), "transactions, amounts"],
    ["a changed amount", SQL.replace("1250", "1251"), "amounts"],
    ["an unreadable copy", "PGDMP?", "syntax error"]
  ])("reports %s, without any amount", async (_, sql, reason) => {
    const { ok } = await checkRestore(await save("2026-12-25", sql));
    expect(ok).toBe(false);
    expect((await result()).reason).toContain(reason);
    expect(JSON.stringify(await result())).not.toMatch(/125\d/);
    expect(await leftovers()).toEqual([]);
    expect(await prisma.signalement.findFirst()).toMatchObject({
      operation: "backup.check finea-base-2026-12-25.dump"
    });
  });

  it("does not start when the disk could fill up", async () => {
    disk.free = 1000;
    expect(await checkRestore(await save("2026-12-25"))).toMatchObject({
      ok: false,
      reason: expect.stringContaining("free space")
    });
  });

  it("runs once a week, and on the next copy after a failure", async () => {
    await save("2026-12-25", "PGDMP?");
    await checkRestoreWeekly();
    const first = await result();
    expect(first.ok).toBe(false);
    await checkRestoreWeekly();
    expect(await result()).toEqual(first);

    // The latest one is told by the time it was made, which both share here.
    await rm(path.join(directory, "finea-base-2026-12-25.dump"));
    await save("2026-12-26");
    await checkRestoreWeekly();
    const second = await result();
    expect(second).toMatchObject({ ok: true, copy: "finea-base-2026-12-26.dump" });
    await save("2026-12-27");
    await checkRestoreWeekly();
    expect(await result()).toEqual(second);
    vi.setSystemTime(new Date("2026-12-31T13:00:00Z"));
    await checkRestoreWeekly();
    expect((await result()).date).toContain("2026-12-31");
  });

  it("leaves alone a copy that does not say what it holds", async () => {
    const file = await save("2026-12-25");
    await rm(file.replace(".dump", ".json"));
    await checkRestoreWeekly();
    await expect(result()).rejects.toThrow();
  });

  it("keeps the result of the latest copy when an older one is tried by hand", async () => {
    const old = await save("2026-12-01", "PGDMP?");
    await utimes(old, new Date("2026-12-01"), new Date("2026-12-01"));
    const latest = await save("2026-12-25");
    expect((await checkRestore(latest)).ok).toBe(true);
    const kept = await result();
    expect((await checkRestore(old)).ok).toBe(false);
    await rm(old.replace(".dump", ".json"));
    expect((await checkRestore(old)).reason).toContain("nothing to compare");
    expect(await result()).toEqual(kept);
    expect(await prisma.signalement.count()).toBe(0);
  });

  it("does not disturb a check under way", async () => {
    const file = await save("2026-12-25");
    const other = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await other.connect();
    try {
      await other.query("SELECT pg_advisory_lock(hashtext('restore_check'))");
      expect((await checkRestore(file)).reason).toContain("Another check is running");
      await expect(result()).rejects.toThrow();
      expect(await prisma.signalement.count()).toBe(0);
    } finally {
      await other.end();
    }
    expect((await checkRestore(file)).ok).toBe(true);
  });

  // Last: a result that could not be written stays in memory.
  it("does not start again every hour when its result cannot be written", async () => {
    await save("2026-12-25", "PGDMP?");
    // A folder in its place.
    await mkdir(path.join(directory, `finea-essai.json.${process.pid}.partiel`));
    await checkRestoreWeekly();
    expect(await backupsAreFine()).toBe(false);
    const counts = () =>
      prisma.signalement.findMany({
        select: { operation: true, occurrenceCount: true },
        orderBy: { operation: "asc" }
      });
    const before = await counts();
    expect(before).toEqual([
      { operation: "backup.check finea-base-2026-12-25.dump", occurrenceCount: 1 },
      { operation: "backup.check.result", occurrenceCount: 1 }
    ]);
    await checkRestoreWeekly();
    expect(await counts()).toEqual(before);
  });
});
