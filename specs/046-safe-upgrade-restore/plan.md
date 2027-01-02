# Implementation Plan: Mise à jour sûre et restauration testée

**Branch**: `046-safe-upgrade-restore` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A new `backend/src/upgrade.ts` replaces `prisma migrate deploy` in the image: it copies the database if a migration is
waiting, then runs it. `backups.service.ts` also writes what each copy holds; a new `restore-check.service.ts` restores
the latest one into a temporary database every week and compares. The hourly timer of `server.ts` calls it.

## Design Decisions

**Before an upgrade**

- **A migration is waiting** when a folder of `prisma/migrations` has no finished row in `_prisma_migrations`. No such
  table: the installation is new, there is nothing to copy.
- **Named `finea-avant-<last migration applied>-<date and time>.dump`**: it says which version of the base it goes with,
  and its own prefix keeps it out of the 30 daily ones, and of "the copy of the day is there" (FR-003, FR-004).
- **No new copy after a failed migration**: Docker restarts the container in a loop, and the copies of a damaged base
  would push out the good one. Prisma leaves an unfinished row when a migration fails: the copy is then skipped, and
  Prisma refuses to go on by itself.
- **Without `BACKUP_DIR` in production, or when the copy fails, it stops**, unless `UPGRADE_WITHOUT_BACKUP=true`.
- **To go back**, the copy is restored into a new database, which then takes the name of the old one. `pg_restore --clean`,
  documented today, leaves the tables that the failed version added: the next upgrade would fail on them. It also
  keeps the old base until the new one is complete. The restore section of `README.md` changes to this for every case.

**What a copy holds**

- **A `.json` file next to it**: the number of rows of every table, and the total of the amounts by foyer and type.
- **Counted in the same snapshot** (`pg_export_snapshot`, then `pg_dump --snapshot`), otherwise an entry made during the
  copy would make a good copy look wrong. Through a `pg` client, since Prisma limits how long a transaction lasts.
- **Written before the copy, renamed once it is there**, and deleted with it. A second copy of the day that fails leaves
  the first one and its contents as they were: a copy without this file is an old one, and is
  not checked.

**Restore check**

- **In `<database>_essai`, on the same server**: dropped before and after, so an interrupted one leaves nothing for long.
  The same function counts both sides. `RESTORE_COMMAND` (default `pg_restore`) works like `BACKUP_COMMAND`, and reads
  the copy on its standard input.
- **Due after 6 days**, since the timer only runs every hour, or as soon as there is a newer copy after a failure. The
  last result is a file of `BACKUP_DIR`, `finea-essai.json`: no table, and it survives a restore.
- **Not run unless the disk has twice the size of the base free**: filling it would stop the real database. The free
  space read is the one of `BACKUP_DIR`; `README.md` says so for a database kept on another disk.
- **One at a time**, under an advisory lock: two would drop each other's database.
- **By hand**: `node dist/src/check-backup.js [file]`, `npm run backup:check` in development.

**Watching**

- **`GET /api/health/backups`**: 200 or 503, next to `/api/health`, which does not change, so that neither Docker nor the
  monitoring service takes the app for stopped (FR-013). Late: no copy for 36 hours, no `BACKUP_DIR` in production, or a
  last check that failed.
- **Emails go through `captureSignalement`** (031), which already sends one a day at most.

**Encryption**

- **`BACKUP_KEY` and the `openssl` command**, already in the image, as a pipe between `pg_dump` and the file: nothing in
  clear touches the disk, the key travels in the environment, and a copy can be opened on any machine without Finéa.
  Tried on this Mac: `enc -aes-256-cbc -pbkdf2 -pass env:BACKUP_KEY`, both ways. Files end with `.enc`.
- **Its limit**: it hides, it does not sign. A damaged copy is found by the check, not by the key.
- **The `.json` file is encrypted too**; `finea-essai.json` holds no amount nor name.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | The check compares every foyer's totals to the cent. Nothing writes to the real base except the migrations. |
| II. Real vs. Projected | Not concerned. |
| III. Household & Member Integrity | Incidents name a copy and tables, never a foyer or an amount. The temporary base is on the same private server. |
| IV. Accessibility | No screen. |
| V. Simplicity | `pg_dump`, `pg_restore` and `openssl` do the work. No dependency, no table. |

**Result**: PASS.

## Risks

- **A failed copy keeps Finéa stopped**: chosen in the spec. The reason is the last line of the container's log.
- **The check loads the server** for as long as the restore lasts: it follows the nightly copy, between midnight and 1 a.m.
- **The new image needs the new `CMD`**: an installation without Docker must run `upgrade.js` itself, said in `README.md`.

## Tests

`backups.test.ts` (names, retention, contents, key), `upgrade.test.ts` and `restore-check.test.ts` with fake commands,
`production.test.ts` for the address. By hand, on a copy of the demo household: a migration that fails, the way back, a
truncated copy, an encrypted one.
