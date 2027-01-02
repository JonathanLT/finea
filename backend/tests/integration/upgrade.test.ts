import { chmod, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { backUpIfMigrating } from "../../src/modules/backups/before-upgrade.js";

describe("Copy before an upgrade (046)", () => {
  let directory: string;
  let migrations: string;
  const copies = async () => (await readdir(directory)).filter((name) => name.endsWith(".dump"));
  const command = async (script: string) => {
    const file = path.join(directory, "dump.sh");
    await writeFile(file, `#!/bin/sh\n${script}\n`);
    await chmod(file, 0o700);
    vi.stubEnv("BACKUP_COMMAND", file);
  };

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "finea-"));
    migrations = path.join(directory, "migrations");
    await mkdir(path.join(migrations, "20991231000000_next"), { recursive: true });
    vi.stubEnv("BACKUP_DIR", directory);
    vi.stubEnv("BACKUP_KEY", "");
    await command("echo ok");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await prisma.$executeRaw`DELETE FROM _prisma_migrations WHERE id = 'failed'`;
    await rm(directory, { recursive: true });
  });

  it("is made when a migration is waiting, and named after the version it goes with", async () => {
    const file = await backUpIfMigrating(migrations);
    expect(path.basename(file!)).toMatch(/^finea-avant-\d{14}-2026-12-25-\d{6}\.dump$/);
    expect(await copies()).toEqual([path.basename(file!)]);
  });

  it("is not made when nothing changes", async () => {
    expect(await backUpIfMigrating()).toBeNull();
    expect(await copies()).toEqual([]);
  });

  it("is not made for a new database", async () => {
    const url = new URL(process.env.DATABASE_URL!);
    const name = `${url.pathname.slice(1)}_new`;
    await prisma.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}"`);
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    try {
      url.pathname = name;
      vi.stubEnv("DATABASE_URL", url.href);
      expect(await backUpIfMigrating(migrations)).toBeNull();
    } finally {
      await prisma.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    }
  });

  it("stops the upgrade when it fails", async () => {
    await command("echo 'disk full' >&2; exit 1");
    await expect(backUpIfMigrating(migrations)).rejects.toThrow("disk full");
    expect(await copies()).toEqual([]);
  });

  it("goes on without a copy that fails when told to, and says so", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await command("echo 'disk full' >&2; exit 1");
    vi.stubEnv("UPGRADE_WITHOUT_BACKUP", "true");
    expect(await backUpIfMigrating(migrations)).toBeNull();
    expect(String(log.mock.calls[0][1])).toContain("disk full");
    expect(await copies()).toEqual([]);
    log.mockRestore();
  });

  it("does not push the good copy out when a failed migration is tried again", async () => {
    await prisma.$executeRaw`INSERT INTO _prisma_migrations (id, checksum, migration_name)
      VALUES ('failed', '', '20991231000000_next')`;
    expect(await backUpIfMigrating(migrations)).toBeNull();
    expect(await copies()).toEqual([]);
  });

  it("is required in production, unless told otherwise", async () => {
    vi.stubEnv("BACKUP_DIR", "");
    expect(await backUpIfMigrating(migrations)).toBeNull();
    vi.stubEnv("NODE_ENV", "production");
    await expect(backUpIfMigrating(migrations)).rejects.toThrow("BACKUP_DIR");
    vi.stubEnv("UPGRADE_WITHOUT_BACKUP", "true");
    expect(await backUpIfMigrating(migrations)).toBeNull();
  });
});
