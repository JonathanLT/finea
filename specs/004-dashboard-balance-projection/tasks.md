---

description: "Task list for the Dashboard & Balance Projection feature"
---

# Tasks: Dashboard & Balance Projection

**Input**: Design documents from `/specs/004-dashboard-balance-projection/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml,
quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching money math (Principle I), the
real/projected distinction (Principle II), or foyer/member scoping (Principle III), which
this entire feature is.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P3) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US3)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/`, `backend/tests/` and `frontend/src/` — this
feature adds a `dashboard` module alongside the existing `auth`/`foyers`/`members`/
`invitations`/`transactions`/`recurring-rules` modules, reusing
`generateDueTransactionsForFoyer` and `stepOccurrence`/`collectDueOccurrences` from the
existing `recurring-rules` module as-is. No new sub-project, dependency, or migration.

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's own module, reusing the existing project as-is

- [X] T001 Create the `backend/src/modules/dashboard/` module directory and the
  `frontend/src/pages/Dashboard.tsx` / `frontend/src/components/MonthNavigator.tsx` entries
  per plan.md's Project Structure (no new dependency or sub-project is introduced)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The request skeleton and base figures every user story's response builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Implement `computeMonthlyOverview(foyerId, month?)` in
  `backend/src/modules/dashboard/dashboard.service.ts`: first call
  `generateDueTransactionsForFoyer(foyerId, today)` (reused unchanged from
  `backend/src/modules/recurring-rules/generation.service.ts`, FR-013), then resolve the
  viewed month (`MonthlyOverview.month`, pattern `YYYY-MM`, defaulting to today's month per
  FR-008) into its first/last day, then compute `MonthlyOverview.currentBalanceCents` (FR-001:
  sum of every `Transaction.amountCents` of the foyer dated on or before today, income `+`,
  expense `-`) and `MonthlyOverview.recordedIncomeCents`/`MonthlyOverview.recordedExpenseCents`
  (FR-002: same sum, split by type, restricted to the viewed month) per data-model.md's
  Computation Algorithm steps 1–4
- [X] T003 Implement `GET /api/foyers/{foyerId}/dashboard` in
  `backend/src/modules/dashboard/dashboard.routes.ts`, gated by the existing
  `requireFoyerMember` middleware (FR-007), rejecting a malformed `month` query parameter with
  `400`, and mount the router in `backend/src/app.ts` (depends on T002)

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - View this month's financial overview (Priority: P1) 🎯 MVP

**Goal**: A member opens the dashboard and immediately sees the foyer's current balance,
this month's recorded income and expenses, and a projected end-of-month balance that
accounts for charges still to come.

**Independent Test**: With some transactions recorded and an active recurring rule in
place, open the dashboard and confirm it shows the current balance, this month's recorded
income and expenses, and a projected end-of-month balance reflecting the rule's
still-upcoming occurrence.

### Tests for User Story 1

- [X] T004 [P] [US1] Contract test for `GET /api/foyers/{foyerId}/dashboard` in
  `backend/tests/contract/dashboard.get.test.ts`
- [X] T005 [P] [US1] Integration test: current balance equals the sum of recorded
  transactions dated on or before today, this month's income/expense totals are shown
  separately, the projected end-of-month balance equals the current balance plus a
  still-upcoming occurrence and is visibly distinct from the current balance, and a foyer
  with no transactions shows zero/empty rather than an error (spec US1 scenarios 1–4) in
  `backend/tests/integration/dashboard-overview.test.ts`
- [X] T006 [P] [US1] Integration test: opening the dashboard as the very first request —
  before ever visiting Transactions or Recurring Rules — still generates an
  already-due occurrence into a real transaction, reflected in the current balance (spec
  US1 scenario 5, FR-013) in `backend/tests/integration/dashboard-catchup-generation.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] Implement the projected end-of-month balance computation in
  `computeMonthlyOverview` (`backend/src/modules/dashboard/dashboard.service.ts`): for the
  current or any future viewed month, reuse `stepOccurrence`/`collectDueOccurrences`
  (`backend/src/modules/recurring-rules/occurrence-dates.ts`) to step every active
  `RecurringRule` forward from its own cursor, summing every occurrence due after today and
  on or before the viewed month's last day into `MonthlyOverview.endOfMonthBalanceCents`
  (cumulative on top of `currentBalanceCents`, FR-003) and setting
  `MonthlyOverview.endOfMonthBalanceIsProjected` to `true` (FR-004, FR-005, FR-010) per
  data-model.md's Computation Algorithm step 7 (depends on T002)
- [X] T008 [P] [US1] Implement `dashboardApi.get(foyerId, month?)` in
  `frontend/src/services/dashboardApi.ts`
- [X] T009 [US1] Implement `Dashboard.tsx` rendering the current balance, this month's
  recorded income/expenses, and the projected end-of-month balance with a visible "Projeté"
  text label, never color alone (Constitution IV), in `frontend/src/pages/Dashboard.tsx`
  (depends on T008)
- [X] T010 [US1] Add the `/foyers/:foyerId/dashboard` route and a nav link from the existing
  list pages in `frontend/src/App.tsx` and `frontend/src/pages/TransactionsList.tsx` (depends
  on T009)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - See upcoming recurring charges for the rest of the month (Priority: P2)

**Goal**: A member sees, as a short list, which recurring charges or income are still due
before the viewed month ends.

**Independent Test**: With an active recurring rule whose next occurrence falls later in
the current month, open the dashboard and confirm that occurrence appears in an
upcoming-charges list with its date, category, and amount, clearly marked as not yet
recorded; confirm it disappears once generated as a real transaction.

### Tests for User Story 2

- [X] T011 [P] [US2] Integration test covering: an active rule's later-this-month occurrence
  appears in the upcoming list with its date/amount/category; a deactivated rule contributes
  none; a rule due in a later month does not appear in the current month's list; and an
  occurrence that has since been generated as a real transaction no longer appears in the
  list and is instead reflected in recorded income/expenses (spec US2 scenarios 1–4, FR-006,
  FR-012) in `backend/tests/integration/dashboard-upcoming-list.test.ts`

### Implementation for User Story 2

- [X] T012 [US2] Implement `MonthlyOverview.upcomingOccurrences` in `computeMonthlyOverview`
  (`backend/src/modules/dashboard/dashboard.service.ts`): from T007's stepped occurrences,
  collect the subset whose date falls within the viewed month itself, excluding any
  deactivated rule (FR-012), each as a `ProjectedOccurrence` with `recurringRuleId`, `date`,
  `type`, `category`, and `amountCents` copied from its rule (FR-006) per data-model.md's
  Computation Algorithm step 7 (depends on T007)
- [X] T013 [P] [US2] Render the upcoming-charges list (date, category, amount, "Pas encore
  enregistré" label) in `frontend/src/pages/Dashboard.tsx` (depends on T009, T012)

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Browse a different month (Priority: P3)

**Goal**: A member steps the dashboard back to see how a past month actually turned out, or
forward for a preview of a future month, without losing today's own view.

**Independent Test**: From the dashboard, navigate to the previous month and confirm it
shows that month's own recorded income/expenses and its real end-of-month balance (not a
projection); navigate to a future month and confirm it instead shows a fully projected
overview.

### Tests for User Story 3

- [X] T014 [P] [US3] Integration test: navigating to a fully elapsed past month shows that
  month's recorded income/expenses and its real (not projected) end-of-month balance;
  navigating to a future month shows fully projected figures with no occurrence from an
  intervening month double-counted in the upcoming list; returning to the current month
  restores the live view (spec US3 scenarios 1–3, FR-008, FR-009, FR-011) in
  `backend/tests/integration/dashboard-month-navigation.test.ts`
- [X] T015 [P] [US3] Integration test: a non-member of the foyer is rejected (FR-007), and a
  month before the foyer existed shows zero/empty figures rather than an error (edge case) in
  `backend/tests/integration/dashboard-scoping.test.ts`

### Implementation for User Story 3

- [X] T016 [US3] Implement the past-month branch in `computeMonthlyOverview`
  (`backend/src/modules/dashboard/dashboard.service.ts`): when the viewed month's last day is
  before today, set `MonthlyOverview.isPastMonth` to `true`, compute
  `endOfMonthBalanceCents` as the real cumulative sum of every `Transaction.amountCents` of
  the foyer dated on or before that month's last day (FR-009), set
  `endOfMonthBalanceIsProjected` to `false`, and `upcomingOccurrences` to `[]` (FR-011) per
  data-model.md's Computation Algorithm step 6 (depends on T007, T012)
- [X] T017 [P] [US3] Implement `MonthNavigator.tsx` (previous/current/next month controls) in
  `frontend/src/components/MonthNavigator.tsx`
- [X] T018 [US3] Wire `MonthNavigator` into `Dashboard.tsx`, passing the selected month to
  `dashboardApi.get()` and rendering past-month figures without a "Projeté" label (depends on
  T009, T017)

**Checkpoint**: All three user stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T019 [P] Check WCAG 2.2 AA contrast and keyboard navigation on `Dashboard.tsx` and
  `MonthNavigator.tsx` per Constitution IV
- [X] T020 [P] Add unit tests for the month-resolution helper (default to current month, an
  explicit `month` param, a malformed `month` rejected) in
  `backend/tests/unit/monthly-overview.test.ts`
- [X] T021 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T022 [P] Update `README.md` with any new setup/run notes for this feature (likely none,
  since no new dependency, environment variable, or migration is introduced)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational completion. In principle
  independent, but US2 and US3 both extend the same `computeMonthlyOverview` function and
  `Dashboard.tsx` page US1 creates (T007/T009 are extended by T012/T013 and T016/T018), so in
  practice US1 should land first and the others proceed sequentially
- **Polish (Phase 6)**: Depends on all three user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Service computation before routes/response shape before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Within a story, [P] tasks touch different files and can be done in parallel (e.g., a
  story's test task alongside its frontend service/component pair)
- Across stories, test tasks can be drafted in parallel ahead of their own implementation
  tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for GET /api/foyers/{foyerId}/dashboard in backend/tests/contract/dashboard.get.test.ts"
Task: "Integration test for the overview figures in backend/tests/integration/dashboard-overview.test.ts"
Task: "Integration test for catch-up generation on first visit in backend/tests/integration/dashboard-catchup-generation.test.ts"

# Frontend scaffolding together (after the backend endpoint exists):
Task: "Implement dashboardApi.get() in frontend/src/services/dashboardApi.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: opening the dashboard shows the current balance, this month's
   recorded income/expenses, and a correct projected end-of-month balance
5. Demo if ready — note that without US2 there's no upcoming-charges breakdown yet, and
   without US3 the dashboard only ever shows the current month

### Incremental Delivery

1. Setup + Foundational → request skeleton and base figures ready
2. + US1 → the dashboard shows the household's current situation and projection (MVP)
3. + US2 → the projection becomes inspectable as a concrete list of upcoming charges
4. + US3 → a member can look back at how a past month actually went, or preview a future one
5. + Polish → accessibility check, unit tests, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every field defined in data-model.md (`MonthlyOverview.month`,
  `MonthlyOverview.isPastMonth`, `MonthlyOverview.currentBalanceCents`,
  `MonthlyOverview.recordedIncomeCents`, `MonthlyOverview.recordedExpenseCents`,
  `MonthlyOverview.endOfMonthBalanceCents`, `MonthlyOverview.endOfMonthBalanceIsProjected`,
  `MonthlyOverview.upcomingOccurrences`, `ProjectedOccurrence.recurringRuleId`,
  `ProjectedOccurrence.date`, `ProjectedOccurrence.type`, `ProjectedOccurrence.category`,
  `ProjectedOccurrence.amountCents`) is cited in at least one task above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
