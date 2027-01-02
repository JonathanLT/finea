# Tasks: Point bas du mois

T001 to T005 first. Then US1 and US2 make a first delivery; US3 and US4 can follow in either order.

## Foundation

- [X] T001 Add `alertThresholdCents` to `Foyer` in `backend/prisma/schema.prisma` and write its migration by hand (FR-017)
- [X] T002 Test in `backend/tests/unit/daily-projection.test.ts`: both examples of US1, cents that do not divide, same low twice, income and expense on one day, balance that only rises, last days of a month, 28 and 31 days (FR-001 to FR-005)
- [X] T003 Write the pure calculation in `backend/src/modules/dashboard/daily-projection.ts` (FR-001 to FR-005)
- [X] T004 Test in `backend/tests/integration/daily-low-point.test.ts`: equality with the end-of-month balance, transaction recorded ahead, goal entry, skipped occurrence, transfer to savings and between everyday accounts, nothing written (FR-004, FR-006, FR-007)
- [X] T005 Load what it needs, and check the last day, in the same file (FR-002, FR-004, FR-006)

## US1 - Connaître le moment le plus serré (P1)

- [X] T006 [US1] Return `lowPoint` from `computeAlerts` in `backend/src/modules/alerts/alerts.service.ts`; add it, optional, to `frontend/src/services/alertsApi.ts` (FR-005)
- [X] T007 [US1] Show it in the projection card of `frontend/src/pages/Dashboard.tsx`, and hide `MonthTip` below the threshold; test in `Dashboard.test.tsx`: today, projected, another month, older copy (FR-008, FR-011)

## US2 - Être prévenu avant le creux (P1)

- [X] T008 [US2] Test in `daily-low-point.test.ts`: the three situations, the first certain day, the last day with an end-of-month alert of the same and of a lower level, one email a month (FR-012 to FR-015)
- [X] T009 [US2] Add the alert to `computeAlerts` (FR-012 to FR-016)

## US3 - Comprendre le chemin (P2)

- [X] T010 [US3] Add `GET /:foyerId/daily-projection` to `backend/src/modules/dashboard/dashboard.routes.ts`, tested with a second foyer in `daily-low-point.test.ts`; add it to `frontend/src/services/dashboardApi.ts` (FR-009)
- [X] T011 [US3] Create `frontend/src/components/DailyChart.tsx`: steps, low point, threshold, slider, day details, list; test in `DailyChart.test.tsx` (FR-009, FR-010)
- [X] T012 [US3] Place it in `frontend/src/pages/ProjectionsPage.tsx`, link to it from the dashboard, and withhold the "on track" message below the threshold; test in `ProjectionsPage.test.tsx` (FR-009, FR-011)

## US4 - Choisir sa marge (P3)

- [X] T013 [US4] Test in `daily-low-point.test.ts`: any member, negative refused, activity, another foyer; in `reset-foyer.test.ts`: back to 0 (FR-017, FR-018)
- [X] T014 [US4] Add the route and its log entry to `backend/src/modules/foyers/`, return the threshold with the foyer, and clear it in `resetFoyer` (FR-017, FR-018)
- [X] T015 [US4] Create `frontend/src/components/ThresholdSetting.tsx` in the household section of `SettingsPage.tsx`, add it to `foyersApi.ts`, and word the entry in `frontend/src/lib/activity.ts`; test in `SettingsPage.test.tsx` (FR-017, FR-018)

## Finish

- [X] T016 Translate in `backend/src/locales/` and `frontend/src/locales/` (FR-016)
- [X] T017 Document in `README.md`; add a clarification to specs 012, 026 and 041
- [X] T018 Compare the loading time of the dashboard before and after, on the demo household (SC-005)
- [X] T019 Run `npm run check`, and look at it in the browser, light and dark, wide and narrow, with the keyboard (FR-010)
