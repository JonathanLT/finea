# Tasks: Mise à jour sûre et restauration testée

T001 to T003 first: the stories build on them. US1, then US2, then US3; US4 can wait.

## Foundation

- [X] T001 Test in `backend/tests/integration/backups.test.ts`: the contents file, its presence before the copy, its deletion with it, the two separate retentions (FR-004, FR-008)
- [X] T002 Write `backend/src/modules/backups/contents.ts`: rows by table, totals by foyer and type, for any connection (FR-008)
- [X] T003 Split `backend/src/modules/backups/backups.service.ts`: one function that copies under a given name in a shared snapshot, used by the daily copy (FR-008)

## US1 - Mettre à jour sans risquer les données (P1)

- [X] T004 [US1] Test in `backend/tests/integration/upgrade.test.ts`: migration waiting, none, new base, failed copy, failed migration run again, no folder (FR-001 to FR-004)
- [X] T005 [US1] Write `backend/src/upgrade.ts`: find the waiting migrations, copy, migrate, or stop with the reason (FR-001 to FR-003)
- [X] T006 [US1] Call it from the `CMD` of `Dockerfile`; add `UPGRADE_WITHOUT_BACKUP` to `docker-compose.yml` and `.env.example` (FR-002)
- [X] T007 [US1] Rewrite the restore steps of `README.md`: into a new base, then swap; going back to the previous version, with Docker, Komodo and neither (FR-005)
- [X] T008 [US1] By hand: make a migration fail on a copy of the demo household, follow `README.md`, compare the contents, time it (SC-001, SC-002)

## US2 - Savoir que les copies se restaurent (P1)

- [X] T009 [US2] Test in `backend/tests/integration/restore-check.test.ts`: same contents, different, unreadable copy, not enough space, leftover base, due or not, real base untouched (FR-006 to FR-010)
- [X] T010 [US2] Write `backend/src/modules/backups/restore-check.service.ts` (FR-006 to FR-010)
- [X] T011 [US2] Call it after the daily copy in `backend/src/server.ts`, never twice at once (FR-006)
- [X] T012 [US2] Write `backend/src/check-backup.ts` and the `backup:check` script of `backend/package.json` and `package.json`; add `RESTORE_COMMAND` to `backend/.env.example` (FR-006)
- [X] T013 [US2] By hand: check a real copy, then a truncated one (SC-003)

## US3 - Être prévenu quand les copies s'arrêtent (P2)

- [X] T014 [US3] Test the 36 hours in `backups.test.ts`, and the address in `backend/tests/integration/production.test.ts` (FR-011 to FR-013)
- [X] T015 [US3] Record the delay as an incident in `backups.service.ts`; add `GET /api/health/backups` to `backend/src/app.ts` (FR-011 to FR-013)

## US4 - Des copies illisibles pour les autres (P3)

- [X] T016 [US4] Test in `backups.test.ts`: no clear text in the folder, key absent from the command, failure of either command, old copies in clear (FR-014 to FR-016)
- [X] T017 [US4] Pipe the copy and its contents file through `openssl` when `BACKUP_KEY` is set, both ways; add it to `docker-compose.yml` and both `.env.example` (FR-014 to FR-016)
- [X] T018 [US4] By hand: restore an encrypted copy with the commands of `README.md`

## Finish

- [X] T019 Document in `README.md`: the new address for the monitoring service, the space needed, the key and what losing it means; add a clarification to specs 027 and 028
- [X] T020 Run `npm run check`; build the image, start it on an empty base, then again without any migration waiting (SC-005)
