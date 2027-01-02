import { chmod, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  backUp,
  backUpBeforeUpgrade,
  backUpDaily,
  isBackupLate,
  reportLateBackup
} from "../../src/modules/backups/backups.service.js";
import { readCopy } from "../../src/modules/backups/commands.js";
import { resetDb } from "../helpers.js";

describe("Daily backup (027)", () => {
  let directory: string;
  let command: string;

  /** Stands for pg_dump, which may only live in a container. */
  const pretend = async (script: string) => {
    await writeFile(command, `#!/bin/sh\n${script}\n`);
    await chmod(command, 0o700);
  };
  const copies = async () => (await readdir(directory)).filter((f) => /^finea-base.*dump/.test(f));

  beforeEach(async () => {
    await resetDb();
    directory = await mkdtemp(path.join(tmpdir(), "finea-"));
    command = path.join(directory, "dump.sh");
    vi.stubEnv("BACKUP_DIR", directory);
    vi.stubEnv("BACKUP_COMMAND", `${command} --quiet`);
    vi.stubEnv("BACKUP_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true });
  });

  it("copies the database once a day, for its owner's eyes only", async () => {
    await pretend('echo "$@ $PGDATABASE $PGUSER"');
    await backUpDaily();
    expect(await copies()).toEqual(["finea-base-2026-12-25.dump"]);
    const file = path.join(directory, "finea-base-2026-12-25.dump");
    expect(await readFile(file, "utf8")).toMatch(
      /^--quiet --format=custom --snapshot=[\w-]+ finea\w*_test finea\n$/
    );
    expect((await stat(file)).mode & 0o777).toBe(0o600);

    await pretend("echo again");
    await backUpDaily();
    expect(await readFile(file, "utf8")).not.toContain("again");
  });

  it("copies the source code too, without the passwords", async () => {
    await pretend("echo ok");
    await backUpDaily();
    const { execFileSync } = await import("node:child_process");
    const archive = path.join(directory, "finea-code-2026-12-25.tar.gz");
    const files = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" }).split("\n");
    expect(files).toContain("./backend/src/app.ts");
    expect(files).not.toContain("./backend/.env");
    expect(files.some((file) => file.includes("/node_modules/"))).toBe(false);
  });

  it("keeps the last 30 copies and leaves other files alone", async () => {
    const old = Array.from(
      { length: 31 },
      (_, i) => `finea-base-2026-10-${String(i + 1).padStart(2, "0")}.dump`
    );
    for (const name of [...old, "photos.dump"]) await writeFile(path.join(directory, name), "");
    await pretend("echo ok");
    await backUpDaily();
    expect(await copies()).toEqual([...old.slice(2), "finea-base-2026-12-25.dump"]);
    expect(await readdir(directory)).toContain("photos.dump");
  });

  it("records a failure and leaves neither a partial file nor a lost copy", async () => {
    await writeFile(path.join(directory, "finea-base-2026-12-24.dump"), "yesterday");
    await pretend("echo half; echo 'server closed' >&2; exit 1");
    await backUpDaily();
    expect(await copies()).toEqual(["finea-base-2026-12-24.dump"]);
    expect(await prisma.signalement.findFirst()).toMatchObject({
      operation: "backup",
      detail: expect.stringContaining("server closed")
    });
  });

  it("says next to each copy what it holds, and removes both together (046)", async () => {
    await prisma.user.create({ data: { email: "a@example.com" } });
    // Counted first, in the snapshot that the copy then reads.
    await pretend(`ls ${directory}`);
    await backUpDaily();
    const file = path.join(directory, "finea-base-2026-12-25");
    expect(await readFile(`${file}.dump`, "utf8")).toContain("finea-base-2026-12-25.json");
    expect(JSON.parse(await readFile(`${file}.json`, "utf8"))).toMatchObject({
      rows: { users: 1, transactions: 0 },
      totals: {}
    });

    await pretend("exit 1");
    await backUpBeforeUpgrade("1").catch(() => {});
    expect((await readdir(directory)).some((name) => name.startsWith("finea-avant"))).toBe(false);
  });

  it("leaves a copy and its contents as they were when a second one fails (046)", async () => {
    await pretend("echo ok");
    await backUp();
    const contents = path.join(directory, "finea-base-2026-12-25.json");
    const before = await readFile(contents, "utf8");
    await prisma.user.create({ data: { email: "later@example.com" } });
    await pretend("exit 1");
    await expect(backUp()).rejects.toThrow();
    expect(await readFile(contents, "utf8")).toBe(before);
    expect((await readdir(directory)).some((name) => name.endsWith(".partiel"))).toBe(false);
    await pretend("echo ok");
    await backUp();
    expect(await readFile(contents, "utf8")).not.toBe(before);
  });

  it("names a copy after the day and the time of one same clock (046)", async () => {
    await pretend("echo ok");
    vi.setSystemTime(new Date(2027, 0, 1, 0, 30));
    expect(await backUpBeforeUpgrade("1")).toContain("finea-avant-1-2027-01-01-003000.dump");
  });

  it("keeps 5 copies made before an upgrade, apart from the daily ones (046)", async () => {
    for (let day = 1; day <= 5; day++) {
      // The version does not decide: it goes down when an older one is put back.
      const name = `finea-avant-${99 - day}-2026-12-0${day}-101500`;
      await writeFile(path.join(directory, `${name}.dump`), "");
      await writeFile(path.join(directory, `${name}.json`), "");
    }
    await writeFile(path.join(directory, "finea-base-2026-10-01.dump"), "");
    await pretend("echo ok");
    await backUpBeforeUpgrade("50");
    const names = (await readdir(directory)).filter((name) => name.startsWith("finea-avant"));
    expect(names).toHaveLength(10);
    expect(names.some((name) => name.includes("2026-12-01"))).toBe(false);
    expect(await copies()).toEqual(["finea-base-2026-10-01.dump"]);
  });

  it("reports copies that stopped for 36 hours, whatever the reason (046)", async () => {
    await pretend("echo ok");
    await backUpDaily();
    const file = path.join(directory, "finea-base-2026-12-25.dump");
    const aged = (hours: number) => {
      const date = new Date(Date.now() - hours * 3_600_000);
      return utimes(file, date, date);
    };
    await aged(35);
    await reportLateBackup();
    expect(await isBackupLate()).toBe(false);
    expect(await prisma.signalement.count()).toBe(0);
    await aged(37);
    await reportLateBackup();
    expect(await prisma.signalement.findFirst()).toMatchObject({ operation: "backup.late" });
  });

  describe("with a key (046)", () => {
    beforeEach(() => vi.stubEnv("BACKUP_KEY", "a long secret"));

    it("writes nothing in clear, and reads it back", async () => {
      await writeFile(path.join(directory, "finea-base-2026-12-24.dump"), "old, in clear");
      await pretend('echo "Loyer de Camille $@"');
      await backUpDaily();
      expect(await copies()).toEqual([
        "finea-base-2026-12-24.dump",
        "finea-base-2026-12-25.dump.enc"
      ]);
      const file = path.join(directory, "finea-base-2026-12-25.dump.enc");
      const names = (await readdir(directory)).filter((name) => name.includes("base-2026-12-25"));
      expect(names).toEqual(["finea-base-2026-12-25.dump.enc", "finea-base-2026-12-25.json.enc"]);
      for (const name of names) {
        const raw = await readFile(path.join(directory, name), "latin1");
        expect(raw).not.toMatch(/Camille|users/);
      }
      expect(await readCopy(file)).toContain("Loyer de Camille");
      expect(await readCopy(file)).not.toContain("a long secret");
      vi.stubEnv("BACKUP_KEY", "another");
      await expect(readCopy(file)).rejects.toThrow("openssl");
    });

    it("keeps nothing when either command fails", async () => {
      await pretend("echo half; exit 1");
      await backUpDaily();
      expect((await readdir(directory)).filter((name) => name.includes("base"))).toEqual([]);
      expect(await prisma.signalement.count()).toBe(1);
    });
  });

  it("does nothing when no folder was chosen", async () => {
    vi.stubEnv("BACKUP_DIR", "");
    await pretend("exit 1");
    await backUpDaily();
    expect(await prisma.signalement.count()).toBe(0);
  });
});
