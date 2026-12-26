---

description: "Task list for the Savings Goals feature"
---

# Tasks: Savings Goals

**Input**: Design documents from `/specs/005-savings-goals/`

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
feature adds a `savings-goals` module alongside the existing `auth`/`foyers`/`members`/
`invitations`/`transactions`/`recurring-rules`/`dashboard` modules, and makes one small,
additive change inside the existing `dashboard` module's own
`computeMonthlyOverview` (`backend/src/modules/dashboard/dashboard.service.ts`) rather than
duplicating its balance logic. This is the first feature since Foyer & Members to add a new
Prisma migration (`SavingsGoal`, `GoalEntry`).

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's own module, reusing the existing project as-is

- [X] T001 Create the `backend/src/modules/savings-goals/` module directory and the
  `frontend/src/pages/SavingsGoalsList.tsx` / `frontend/src/services/savingsGoalsApi.ts`
  entries per plan.md's Project Structure (no new dependency or sub-project is introduced)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The persisted schema and the derived-progress computation every user story's
response builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add `SavingsGoal` (`id`, `foyerId`, `createdByUserId`, `name`,
  `targetAmountCents`, `targetDate`, `version`, `createdAt`, `updatedAt`), `GoalEntry` (`id`,
  `goalId`, `foyerId`, `type`, `amountCents`, `date`, `note`, `recordedByUserId`,
  `createdAt`), and the `GoalEntryType` (`contribution` | `withdrawal`) enum to
  `backend/prisma/schema.prisma` per data-model.md, with the `Foyer`/`User` back-relations
  mirroring `RecurringRule`'s own, and run `npx prisma migrate dev` to generate the migration
- [X] T003 Implement the derived `GoalSummary` computation
  (`backend/src/modules/savings-goals/savings-goals.service.ts`): `savedAmountCents` (sum of
  the goal's `GoalEntry.amountCents`, contribution `+`, withdrawal `-`), `progressPercent`
  (`round(savedAmountCents / SavingsGoal.targetAmountCents * 100)`, uncapped), `achieved`
  (`savedAmountCents >= SavingsGoal.targetAmountCents`, FR-009), and `overdue`
  (`SavingsGoal.targetDate` set, before today, and not `achieved`, FR-010) per data-model.md's
  Computation Algorithm
- [X] T004 Implement `GET /api/foyers/{foyerId}/savings-goals` (list, each goal with T003's
  derived fields) in `backend/src/modules/savings-goals/savings-goals.routes.ts`, gated by
  the existing `requireFoyerMember` middleware (FR-013), and mount the router in
  `backend/src/app.ts` (depends on T002, T003)

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Create a goal and contribute toward it (Priority: P1) 🎯 MVP

**Goal**: A member creates a savings goal with a target amount and records money set aside
toward it, seeing its saved amount, progress, and achieved state update, while the foyer's
current balance correctly reflects that the money is no longer available for general
spending.

**Independent Test**: Create a goal with a name and target amount, record one contribution,
and confirm the goal shows an updated saved amount and progress toward its target, and that
the foyer's current balance on the existing Dashboard decreases by the contributed amount.

### Tests for User Story 1

- [X] T005 [P] [US1] Contract test for `POST /api/foyers/{foyerId}/savings-goals` and
  `POST /api/foyers/{foyerId}/savings-goals/{goalId}/entries` (shape, `400` on a zero/negative
  `targetAmountCents`/`amountCents`, `403` for a non-member) in
  `backend/tests/contract/savings-goals.create.test.ts`
- [X] T006 [P] [US1] Integration test: creating a goal starts at 0 saved/0% progress;
  recording a contribution increases its saved amount and progress and decreases the foyer's
  current balance (`GET /api/foyers/{foyerId}/dashboard`'s `currentBalanceCents`) by the same
  amount; a contribution that brings the saved amount to or past the target marks it achieved
  (spec US1 scenarios 1–3, FR-004) in `backend/tests/integration/savings-goal-contribute.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] Implement `createGoal(foyerId, userId, { name, targetAmountCents,
  targetDate }` in `backend/src/modules/savings-goals/savings-goals.service.ts`, validating
  `SavingsGoal.name` (non-empty) and `SavingsGoal.targetAmountCents` (integer `> 0`, FR-001,
  FR-007, data-model.md Validation Rules), accepting the optional `SavingsGoal.targetDate`
  (FR-002) as-is, and wire the `POST /savings-goals` route (depends on T004)
- [X] T008 [US1] Implement `recordEntry(foyerId, goalId, userId, { type, amountCents, date,
  note, version })` in `savings-goals.service.ts`: validate `GoalEntry.amountCents` (integer
  `> 0`, FR-007, data-model.md), and in a single Prisma transaction run the existing
  version-gated `updateMany({ where: { id, foyerId, version: expectedVersion }, data: {
  version: { increment: 1 } } })` pattern against `SavingsGoal` (rejecting with `409` on a
  stale `SavingsGoal.version`, FR-014, research.md #5) followed by inserting the `GoalEntry`
  row, then wire the `POST .../entries` route (FR-003, FR-015) (depends on T004, T007)
- [X] T009 [US1] Implement `netGoalHoldingsCents(foyerId, asOf)` (sum of `GoalEntry.amountCents`
  dated on or before `asOf`, contribution `+`, withdrawal `-`) in
  `backend/src/modules/dashboard/dashboard.service.ts` and subtract it from both
  `currentBalanceCents` (as of today) and a past month's `endOfMonthBalanceCents` (as of that
  month's end) in `computeMonthlyOverview`, per research.md #4 and data-model.md's Dashboard
  integration formula (FR-004, FR-016 — `recordedIncomeCents`/`recordedExpenseCents` are left
  untouched, since they only ever sum `Transaction` rows) (depends on T002)
- [X] T010 [P] [US1] Implement `savingsGoalsApi.create()` and `savingsGoalsApi.recordEntry()`
  in `frontend/src/services/savingsGoalsApi.ts`
- [X] T011 [US1] Implement the goal creation form, the contribution form, and the achieved
  badge (text label, never color alone — Constitution IV) in
  `frontend/src/pages/SavingsGoalsList.tsx` (depends on T010)
- [X] T012 [US1] Add the `/foyers/:foyerId/savings-goals` route and a nav link from the
  existing pages in `frontend/src/App.tsx`, `frontend/src/pages/Dashboard.tsx`,
  `frontend/src/pages/TransactionsList.tsx`, and
  `frontend/src/pages/RecurringRulesList.tsx` (depends on T011)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - See all goals alongside the household's balance (Priority: P2)

**Goal**: A member sees every savings goal the foyer has, each with its own progress, and the
foyer's balance stays honest once money is set aside across more than one goal at once.

**Independent Test**: Create two goals, contribute to each by a different amount, then open
the goals list and the existing dashboard — confirm each goal shows its own progress and the
dashboard's current balance is reduced by the total held across both goals.

### Tests for User Story 2

- [X] T013 [P] [US2] Integration test: two goals with different contributions are each listed
  with their own independent saved amount/progress, and the foyer's current balance is
  reduced by their **combined** total (spec US2 scenarios 1–2) in
  `backend/tests/integration/savings-goals-list.test.ts`

### Implementation for User Story 2

- [X] T014 [US2] Render the full goals list (name, target amount, saved amount, progress per
  goal, per data-model.md's `GoalSummary`) in `frontend/src/pages/SavingsGoalsList.tsx`
  (depends on T011) — no further backend change is needed: T004's list endpoint and T009's
  holdings sum already combine correctly across any number of goals

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Correct or wind down a goal (Priority: P3)

**Goal**: A member adjusts a goal's target, withdraws money back out of a goal, or removes a
goal that's no longer wanted, with every write protected against acting on stale data.

**Independent Test**: Edit a goal's target amount and confirm its progress percentage
recalculates; withdraw part of a goal's saved amount and confirm the goal's saved amount
decreases while the foyer's balance increases by the same amount; delete a goal and confirm
it and its history disappear.

### Tests for User Story 3

- [X] T015 [P] [US3] Integration test: editing a goal's target amount recalculates its
  progress percentage; a withdrawal larger than the goal's current saved amount is rejected
  with `400` (FR-006); a valid withdrawal decreases the goal's saved amount and increases the
  foyer's current balance by the same amount (FR-005); reusing a stale `version` on an edit,
  a withdrawal, or a delete is rejected with `409` (FR-014); deleting a goal removes it and
  its entries from the list (spec US3 scenarios 1–3, edge cases) in
  `backend/tests/integration/savings-goal-edit-withdraw-delete.test.ts`

### Implementation for User Story 3

- [X] T016 [US3] Implement `editGoal(foyerId, goalId, userId, changes, expectedVersion)` in
  `savings-goals.service.ts` using the same version-gated `updateMany` pattern as T008
  (`409` on a stale `SavingsGoal.version`, FR-011, FR-014), validating a changed
  `SavingsGoal.targetAmountCents` stays `> 0` (data-model.md), and wire the `PATCH` route
  (depends on T004, T007)
- [X] T017 [US3] Extend `recordEntry` (T008) to reject a `withdrawal` whose
  `GoalEntry.amountCents` is greater than the goal's current derived `savedAmountCents`, with
  `400` (data-model.md Validation Rules, FR-006) (depends on T008)
- [X] T018 [US3] Implement `deleteGoal(foyerId, goalId, expectedVersion)` in
  `savings-goals.service.ts` using the same version-gated `deleteMany` pattern (`409` on a
  stale `SavingsGoal.version`, FR-014), cascading its `GoalEntry` rows per data-model.md
  (FR-012), and wire the `DELETE` route (depends on T004)
- [X] T019 [P] [US3] Implement `savingsGoalsApi.edit()`, `savingsGoalsApi.recordEntry()`'s
  withdrawal path, and `savingsGoalsApi.remove()` in
  `frontend/src/services/savingsGoalsApi.ts`
- [X] T020 [US3] Implement the edit form, the withdrawal form, the delete action, and the
  overdue badge (text label, never color alone — Constitution IV) in
  `frontend/src/pages/SavingsGoalsList.tsx` (depends on T016, T017, T018, T019)

**Checkpoint**: All three user stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T021 [P] Check WCAG 2.2 AA contrast and keyboard navigation on
  `SavingsGoalsList.tsx` per Constitution IV
- [X] T022 [P] Add unit tests for the `GoalSummary` derivation (`progressPercent` rounding,
  the `achieved` threshold, and `overdue` classification) in
  `backend/tests/unit/goal-summary.test.ts`
- [X] T023 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T024 [P] Update `README.md` with this feature's migration step (`npx prisma migrate
  dev`), the first new migration since Foyer & Members

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational completion. In principle
  independent, but US2's test exercises the same list endpoint and dashboard-subtraction code
  US1 builds (no new backend code of its own), and US3 extends the same `recordEntry` and
  reuses the same route file US1 creates, so in practice US1 should land first and the others
  proceed sequentially
- **Polish (Phase 6)**: Depends on all three user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Service computation before routes/response shape before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Within a story, [P] tasks touch different files and can be done in parallel (e.g., a
  story's test task alongside its frontend service task)
- Across stories, test tasks can be drafted in parallel ahead of their own implementation
  tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for POST savings-goals and POST entries in backend/tests/contract/savings-goals.create.test.ts"
Task: "Integration test for creating a goal and contributing in backend/tests/integration/savings-goal-contribute.test.ts"

# Frontend scaffolding together (after the backend endpoints exist):
Task: "Implement savingsGoalsApi.create()/recordEntry() in frontend/src/services/savingsGoalsApi.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: creating a goal and recording a contribution updates its saved
   amount/progress/achieved state, and the dashboard's current balance decreases accordingly
5. Demo if ready — note that without US2 only one goal's experience has been exercised, and
   without US3 there's no way yet to correct a mistake or remove a goal

### Incremental Delivery

1. Setup + Foundational → schema and derived-progress computation ready
2. + US1 → a household can create a goal and watch it fill up, with the balance kept honest
   (MVP)
3. + US2 → the full picture across every goal at once
4. + US3 → a household can adjust, correct, or remove a goal over time
5. + Polish → accessibility check, unit tests, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every field defined in data-model.md (`SavingsGoal.id`, `SavingsGoal.foyerId`,
  `SavingsGoal.createdByUserId`, `SavingsGoal.name`, `SavingsGoal.targetAmountCents`,
  `SavingsGoal.targetDate`, `SavingsGoal.version`, `SavingsGoal.createdAt`,
  `SavingsGoal.updatedAt`, `GoalEntry.id`, `GoalEntry.goalId`, `GoalEntry.foyerId`,
  `GoalEntry.type`, `GoalEntry.amountCents`, `GoalEntry.date`, `GoalEntry.note`,
  `GoalEntry.recordedByUserId`, `GoalEntry.createdAt`, `GoalSummary.savedAmountCents`,
  `GoalSummary.progressPercent`, `GoalSummary.achieved`, `GoalSummary.overdue`) is cited in at
  least one task above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
