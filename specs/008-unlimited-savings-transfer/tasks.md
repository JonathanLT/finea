---

description: "Task list for the Épargne illimitée et virements automatiques feature"
---

# Tasks: Épargne illimitée et virements automatiques dépense → épargne

**Input**: Design documents from `/specs/008-unlimited-savings-transfer/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml,
quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching money math (Principle I) or
foyer/member scoping (Principle III); this feature's core (auto-linking a transaction to a
goal entry, and the Dashboard double-counting fix) is exactly that.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P2) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US3)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/modules/{savings-goals,transactions,
recurring-rules,dashboard}/`, `backend/tests/`, and `frontend/src/`. This feature adds one
new backend file (`savings-link.service.ts`) and one new migration; no new module, page, or
dependency is introduced.

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's one new file, reusing the existing project as-is

- [X] T001 Create `backend/src/modules/savings-goals/savings-link.service.ts` (empty module
  file) per plan.md's Project Structure — the shared routine Phase 2 implements into it (no
  new dependency or sub-project is introduced)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The schema, the shared link/unlink/sync routine, and the derived response
fields every user story builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add `Foyer.defaultSavingsGoalId` (nullable, `@unique`, FK → `SavingsGoal`,
  `onDelete: Restrict`), `GoalEntry.sourceTransactionId` (nullable, `@unique`, FK →
  `Transaction`, `onDelete: Cascade`), and `GoalEntry.updatedAt` (`@updatedAt`) to
  `backend/prisma/schema.prisma` per data-model.md, including the matching back-relation
  `Transaction.linkedGoalEntry`, and run `npx prisma migrate dev` to generate the migration
- [X] T003 Implement the **link**/**unlink**/**sync** routine in
  `backend/src/modules/savings-goals/savings-link.service.ts` per data-model.md's "The
  link / unlink / sync routine": `link(transaction)` creates a `GoalEntry`
  (`type: "contribution"`, `amountCents`/`date` copied from the transaction,
  `sourceTransactionId` set to it, FR-003/FR-005) targeting the foyer's
  `Foyer.defaultSavingsGoalId` goal, bumping that goal's `version`, only when the
  transaction has no `linkedGoalEntry` yet and the foyer has a `defaultSavingsGoalId`
  (FR-006); `unlink(transaction)` deletes its `linkedGoalEntry` and bumps that entry's
  goal's `version` (FR-010); `sync(transaction)` updates the linked `GoalEntry`'s
  `amountCents`/`date` to match and bumps `GoalEntry.updatedAt` (FR-008) — each wrapped in
  its own `prisma.$transaction` (depends on T002)
- [X] T004 Add the derived response fields to each module's existing `toApi()`: `isDefault`
  (`SavingsGoal`, `goal.id === foyer.defaultSavingsGoalId`) in
  `backend/src/modules/savings-goals/savings-goals.service.ts`; `origin`
  (`GoalEntry.sourceTransactionId == null ? "manual" : "automatic"`) in the same file;
  `linkedGoalEntryId` (`transaction.linkedGoalEntry?.id ?? null`) in
  `backend/src/modules/transactions/transactions.service.ts` (depends on T002)

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Un virement vers l'épargne se reflète automatiquement (Priority: P1) 🎯 MVP

**Goal**: Recording an "Épargne" expense — by hand or via a recurring rule — automatically
creates a matching contribution on the foyer's designated default savings goal, stays in
sync through edits/re-categorization/deletion, is backfilled once when a default is first
designated, and never lets that goal be deleted while it holds the designation.

**Independent Test**: Designate a goal as default, record an "Épargne" expense, and confirm
the goal's saved amount increases by the same amount with no second manual entry; delete
that expense and confirm the saved amount drops back down.

### Tests for User Story 1

- [X] T005 [P] [US1] Contract test for `PATCH /api/foyers/{foyerId}/savings-goals/{goalId}/default`
  (toggles `isDefault`, `404` unknown goal, `409` stale `version`, `403` non-member) in
  `backend/tests/contract/savings-goals.default.test.ts`
- [X] T006 [P] [US1] Integration test: a manually recorded "Épargne" expense auto-creates a
  linked contribution (FR-003); editing its amount/date syncs the linked entry (FR-008);
  changing its category away from/into "Épargne" unlinks/relinks it (FR-009); deleting it
  removes the linked entry (FR-010) — spec US1 scenarios 1–2 — in
  `backend/tests/integration/epargne-transaction-auto-link.test.ts`
- [X] T007 [P] [US1] Integration test: a recurring rule's generated "Épargne" transactions
  auto-link exactly like a manual one, with no duplicate link on a repeated generation call
  (FR-003, research.md #6) in
  `backend/tests/integration/epargne-recurring-auto-link.test.ts`
- [X] T008 [P] [US1] Integration test: designating a goal as default backfills every
  currently-unlinked "Épargne" expense the foyer already has exactly once, with no
  duplicate on a repeated designation (FR-007) in
  `backend/tests/integration/default-goal-backfill.test.ts`
- [X] T009 [P] [US1] Integration test: deleting the foyer's current default goal is
  rejected with `400` until another goal is designated or the designation is cleared
  (FR-013) in `backend/tests/integration/default-goal-deletion-guard.test.ts`
- [X] T010 [P] [US1] Integration test: an auto-linked contribution reduces the Dashboard's
  `currentBalanceCents` exactly once (via its source transaction), never a second time
  through `netGoalHoldingsCents`, while a manual contribution still reduces it exactly once
  as before (research.md #7, Constitution Principle I) in
  `backend/tests/integration/dashboard-no-double-count.test.ts`

### Implementation for User Story 1

- [X] T011 [US1] Implement `setDefaultGoal(foyerId, goalId, userId, isDefault,
  expectedVersion)` in `backend/src/modules/savings-goals/savings-goals.service.ts`:
  version-gate against `SavingsGoal.version`; when `isDefault: true`, set
  `Foyer.defaultSavingsGoalId` to this goal and run T003's `link()` over every `Transaction`
  with this `foyerId`, `category: epargne`, `type: expense`, `linkedGoalEntry: null`
  (FR-004, FR-005, FR-007, data-model.md "Designating/clearing the default goal" step 1);
  when `isDefault: false`, clear `Foyer.defaultSavingsGoalId` only if it currently equals
  this goal (step 2); wire `PATCH /savings-goals/{goalId}/default` (depends on T003, T004)
- [X] T012 [US1] Add the deletion guard to `deleteGoal`
  (`savings-goals.service.ts`): reject with `400` before the delete when
  `Foyer.defaultSavingsGoalId` equals the goal being deleted (FR-013, data-model.md step 3)
  (depends on T011)
- [X] T013 [US1] Call T003's `link()` from `recordTransaction`
  (`backend/src/modules/transactions/transactions.service.ts`) after creating a new
  "Épargne" expense (FR-003, FR-005, FR-006 — the transaction is still recorded normally
  when `link()`'s preconditions aren't met) (depends on T003, T004)
- [X] T014 [US1] In `editTransaction` (`transactions.service.ts`), call T003's `unlink()`
  when the category leaves `epargne`, `link()` when it enters `epargne`, and `sync()` when
  it stays `epargne` and `amountCents`/`date` changed (FR-008, FR-009, data-model.md's
  call-site table) (depends on T003, T013)
- [X] T015 [US1] Call T003's `unlink()` from `deleteTransaction`
  (`transactions.service.ts`) before deleting a linked "Épargne" expense, in the same
  `prisma.$transaction` (FR-010) (depends on T003, T013)
- [X] T016 [US1] In `generateDueTransactions`
  (`backend/src/modules/recurring-rules/generation.service.ts`), after the existing
  `createMany`, re-query the just-inserted batch
  (`recurringRuleId: rule.id, date: { in: due }`) and call T003's `link()` on every row in
  it whose category is `epargne` (FR-003, research.md #6) (depends on T003)
- [X] T017 [US1] Update `netGoalHoldingsCents`
  (`backend/src/modules/dashboard/dashboard.service.ts`) to sum only `GoalEntry` rows with
  `sourceTransactionId: null` (research.md #7, Constitution Principle I) (depends on T002)
- [X] T018 [P] [US1] Implement `savingsGoalsApi.setDefault()` in
  `frontend/src/services/savingsGoalsApi.ts` and surface `linkedGoalEntryId` on the
  `Transaction` type in `frontend/src/services/transactionsApi.ts`
- [X] T019 [US1] Add the default-goal toggle to
  `frontend/src/components/SavingsGoalRow.tsx` and the "aucun objectif désigné" banner to
  `frontend/src/pages/SavingsGoalsList.tsx`, shown when an unlinked "Épargne" expense
  exists and no default goal is set (FR-006) (depends on T018)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - Épargner sans plafond (Priority: P1)

**Goal**: A household can set a very high target and keep contributing past it, with no
product-imposed ceiling.

**Independent Test**: Create a goal with a very high target amount, contribute past it, and
confirm neither step is rejected for exceeding a limit.

### Tests for User Story 2

- [X] T020 [P] [US2] Regression test: creating a goal with `targetAmountCents` at the
  shared numeric ceiling succeeds with no plafond error, and a contribution recorded after
  the goal is already `achieved` is accepted and increases `savedAmountCents` further
  (FR-001, FR-002, spec US2 scenarios 1–2, research.md #1) in
  `backend/tests/unit/savings-goal-unlimited.test.ts`

### Implementation for User Story 2

No implementation task: research.md #1 confirms `SavingsGoal.targetAmountCents` already
shares the transactions module's ceiling with no extra product-chosen cap, and `recordEntry`
already never blocks a contribution once `achieved`. T020 is the only task this story needs.

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Suivre l'origine de chaque contribution (Priority: P2)

**Goal**: A member viewing a goal's history can tell an automatically-linked contribution
apart from one recorded directly on the goal.

**Independent Test**: Record one automatic (via an "Épargne" expense) and one manual
contribution on the same goal, then confirm the entries list distinguishes them by origin.

### Tests for User Story 3

- [X] T021 [P] [US3] Contract test for `GET /api/foyers/{foyerId}/savings-goals/{goalId}/entries`
  (shape including `origin`, `403` non-member, `404` unknown goal) in
  `backend/tests/contract/savings-goals.entries-list.test.ts`
- [X] T022 [P] [US3] Integration test: a goal with one auto-linked and one manually
  recorded entry lists both via `GET .../entries`, each tagged with the correct
  `GoalEntry.origin` (spec US3 scenario 1, FR-011) in
  `backend/tests/integration/savings-goal-entries-origin.test.ts`

### Implementation for User Story 3

- [X] T023 [US3] Implement `listEntries(foyerId, goalId)` in `savings-goals.service.ts`
  returning each `GoalEntry` with its `origin` (T004), and wire
  `GET /savings-goals/{goalId}/entries` (depends on T004)
- [X] T024 [P] [US3] Implement `savingsGoalsApi.listEntries()` in
  `frontend/src/services/savingsGoalsApi.ts`
- [X] T025 [US3] Render the entry history on `SavingsGoalRow.tsx` with an
  "Automatique"/"Manuel" text label per entry — never an icon or color alone (Constitution
  IV), per FR-011/SC-004 (depends on T024)

**Checkpoint**: All three user stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T026 [P] Regression test confirming manually recorded contributions/withdrawals are
  unaffected by this feature — `GoalEntry.sourceTransactionId` stays `null` and behaves
  exactly as in 005 (FR-012) in `backend/tests/integration/savings-goal-contribute.test.ts`
- [X] T027 [P] Check WCAG 2.2 AA contrast and keyboard navigation on the new default toggle
  and entry-origin labels per Constitution IV
- [X] T028 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T029 [P] Update `README.md` with this feature's migration step (`npx prisma migrate
  dev`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational completion. US2 (Phase 4) is
  fully independent (no shared code with US1 beyond the already-shipped 005 behavior it
  regression-tests). US3 (Phase 5) depends on US1 having created at least one auto-linked
  entry to exercise `origin` meaningfully, though its own endpoint (`listEntries`) only
  needs Foundational
- **Polish (Phase 6)**: Depends on all three user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Schema/shared routine (Foundational) before service logic before routes before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Within a story, `[P]` tasks touch different files and have no dependency on an
  incomplete task (e.g., US1's five integration test files, T005–T010, can all be drafted
  in parallel)
- Across stories, test tasks can be drafted in parallel ahead of their own implementation
  tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for PATCH savings-goals/.../default in backend/tests/contract/savings-goals.default.test.ts"
Task: "Integration test for manual Épargne auto-link in backend/tests/integration/epargne-transaction-auto-link.test.ts"
Task: "Integration test for recurring Épargne auto-link in backend/tests/integration/epargne-recurring-auto-link.test.ts"
Task: "Integration test for default-goal backfill in backend/tests/integration/default-goal-backfill.test.ts"
Task: "Integration test for default-goal deletion guard in backend/tests/integration/default-goal-deletion-guard.test.ts"
Task: "Integration test for no Dashboard double-count in backend/tests/integration/dashboard-no-double-count.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: designating a default goal and recording an "Épargne" expense
   (manual or recurring) auto-creates a correctly-synced contribution, with the Dashboard
   balance moving exactly once
5. Demo if ready — note that without US3 there's no way yet to see which entries were
   automatic vs. manual, and US2 is already true regardless of demo order

### Incremental Delivery

1. Setup + Foundational → schema and link/unlink/sync routine ready
2. + US1 → the household's "Épargne" expenses and savings goal stay in sync automatically
   (MVP)
3. + US2 → confirmed, by test, that no ceiling blocks a household's savings (already true)
4. + US3 → a household can tell automatic and manual contributions apart in a goal's history
5. + Polish → accessibility check, manual-entry regression check, quickstart validation

---

## Notes

- `[P]` tasks touch different files and have no dependency on an incomplete task
- `[Story]` labels trace each task back to its spec.md user story
- Every field defined in data-model.md is cited in at least one task above:
  `Foyer.defaultSavingsGoalId` (T002, T011, T012, T019), `SavingsGoal.isDefault` (T004,
  T011), `GoalEntry.sourceTransactionId` (T002, T003, T023), `GoalEntry.updatedAt` (T002,
  T003), `GoalEntry.origin` (T004, T023), `Transaction.linkedGoalEntry` (T002, T003),
  `Transaction.linkedGoalEntryId` (T004, T018)
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
