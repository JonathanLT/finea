# Implementation Plan: Sauvegarde automatique

**Branch**: `027-automatic-backup` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`backend/src/modules/backups/backups.service.ts` runs `pg_dump` into `BACKUP_DIR`. The hourly timer of
`server.ts`, which already sends the emails, calls it. `npm run backup` does it at once.

## Design Decisions

- **`pg_dump`, not a home-made export**: complete, consistent, and restored by a standard tool.
- **`BACKUP_COMMAND`** (default `pg_dump`): on a Mac, PostgreSQL only lives in its container, so the
  command goes through `docker exec`. The connection is given in the `PG*` variables (FR-006).
- **The file of the day is the only state**: present, there is nothing to do; absent, it is tried again
  at the next hour.
- **Written under a temporary name, renamed once complete** (FR-002).
- **The code too, when it is there** (`../specs`): the project has no other copy. Not in production,
  where the image holds no sources.
- **Plakar takes the folder, not the database**: its PostgreSQL module would need a way into the database,
  which has no open port (028 FR-003). Tried with 1.1.8: backed up, checked, restored, same rows.
- **No system scheduler**: it would be one more thing to install on each machine.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Restoring gives back every cent; checked table by table. |
| II. Real vs. Projected | Not concerned. |
| III. Household & Member Integrity | Files readable by their owner only. |
| IV. Accessibility | No screen. |
| V. Simplicity | One service, two variables, no dependency. |

**Result**: PASS.

## Tests

`backend/tests/integration/backups.test.ts` with a fake command; one real backup and restore by hand.
