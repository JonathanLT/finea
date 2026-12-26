import { chmod, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { backUpDaily } from "../../src/modules/backups/backups.service.js";
import { resetDb } from "../helpers.js";

describe("Daily backup (027)", () => {
  let directory: string;
  let command: string;

  /** Stands for pg_dump, which may only live in a container. */
  const pretend = async (script: string) => {
    await writeFile(command, `#!/bin/sh\n${script}\n`);
    await chmod(command, 0o700);
  };
  const copies = async () => (await readdir(directory)).filter((f) => f.startsWith("finea-base"));

  beforeEach(async () => {
    await resetDb();
    directory = await mkdtemp(path.join(tmpdir(), "finea-"));
    command = path.join(directory, "dump.sh");
    vi.stubEnv("BACKUP_DIR", directory);
    vi.stubEnv("BACKUP_COMMAND", `${command} --quiet`);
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
    expect(await readFile(file, "utf8")).toMatch(/^--quiet --format=custom finea\w*_test finea\n$/);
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

  it("does nothing when no folder was chosen", async () => {
    vi.stubEnv("BACKUP_DIR", "");
    await pretend("exit 1");
    await backUpDaily();
    expect(await prisma.signalement.count()).toBe(0);
  });
});
