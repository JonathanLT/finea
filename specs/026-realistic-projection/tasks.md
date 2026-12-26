# Tasks: Projection réaliste

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Tests**: required for every calculation (constitution, principle I), written before the code.

## Phase 1: Foundational

- [X] T001 Move `BUDGET_CATEGORIES` and `BudgetCategory` to `backend/src/modules/transactions/transactions.validation.ts`, and update `backend/src/modules/budgets/budgets.service.ts` and `budgets.routes.ts`

## Phase 2: User Story 1 - Un solde prévu qui compte la vie courante (P1)

**Goal**: the projected balance subtracts what each category should still cost.

**Independent test**: a foyer with three full months of history, compared with figures worked out by hand.

- [X] T002 [P] [US1] Write `backend/tests/unit/everyday-spending.test.ts` (FR-002 to FR-006): the three examples of the plan, reference months, budget first, several months, February
- [X] T003 [US1] Write the calculation and its queries in `backend/src/modules/dashboard/everyday-spending.ts`
- [X] T004 [P] [US1] Write `backend/tests/integration/realistic-projection.test.ts` (FR-001, FR-007, SC-003)
- [X] T005 [US1] Subtract the estimate and return `everydaySpending` in `backend/src/modules/dashboard/dashboard.service.ts`
- [X] T006 [US1] Add the field to `frontend/src/services/dashboardApi.ts`, and `everydayCents()` to `frontend/src/lib/insights.ts`, tested in `frontend/tests/unit/insights.test.ts`
- [X] T007 [US1] Show the estimated part in `frontend/src/pages/Dashboard.tsx`, and correct `frontend/src/components/MonthTip.tsx` (FR-008, FR-011, FR-016)

## Phase 3: User Story 2 - Comprendre l'estimation (P2)

**Goal**: the Projections page explains the figure, category by category.

**Independent test**: its lines add up to the projected balance.

- [X] T008 [P] [US2] Write `frontend/tests/unit/ProjectionsPage.test.tsx` (FR-009, FR-010, FR-012, FR-016)
- [X] T009 [US2] Add the breakdown to `frontend/src/pages/ProjectionsPage.tsx`

## Phase 4: User Story 3 - Être prévenu à temps, sans fausse alarme (P3)

**Goal**: two levels of negative balance.

**Independent test**: a foyer negative because of the estimate only, then for certain.

- [X] T010 [P] [US3] Add both levels to `backend/tests/integration/alerts.test.ts` and `email-notifications.test.ts` (FR-013 to FR-015)
- [X] T011 [US3] Split the alert in `backend/src/modules/alerts/alerts.service.ts`

## Phase 5: Polish

- [X] T012 Translate the new texts in `backend/src/locales/` and `frontend/src/locales/`, and correct the answer of `frontend/src/pages/SettingsPage.tsx`
- [X] T013 [P] Update `Finea.md`, `README.md`, and add the clarifications to `specs/004-dashboard-balance-projection/spec.md` and `specs/012-proactive-alerts/spec.md`
- [X] T014 Replay the demo household (SC-001), then check both pages in the browser

## Dependencies

T001 → T003 → T005 → the rest. US2 and US3 depend on US1 only. They ship together: a balance that drops
without its explanation would look like a bug.
