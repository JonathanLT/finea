---

description: "Task list for the Recurring Transactions feature"
---

# Tasks: Recurring Transactions

**Input**: Design documents from `/specs/003-recurring-transactions/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching money math (Principle I), the
real/projected distinction (Principle II), or foyer/member scoping (Principle III), which
this entire feature is.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P4) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US4)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/`, `backend/tests/`, `backend/prisma/` and
`frontend/src/`, `frontend/tests/` — this feature adds a `recurring-rules` module alongside
the existing `auth`/`foyers`/`members`/`invitations`/`transactions` modules, with one small
touch-point in the existing `transactions` module; no new sub-project or dependency.

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's own module, reusing the existing project as-is

- [X] T001 Create the `backend/src/modules/recurring-rules/` module directory and the
  `frontend/src/pages/RecurringRulesList.tsx` / `frontend/src/components/` entries per
  plan.md's Project Structure (no new dependency or sub-project is introduced)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add the `RecurringRule` model and `RecurringFrequency` enum to
  `backend/prisma/schema.prisma` per data-model.md — `RecurringRule.foyerId` (required
  reference, cascade delete), `RecurringRule.createdByUserId` (required reference, restrict
  delete), `RecurringRule.type` (required enum `expense`/`income`, reused),
  `RecurringRule.category` (required enum, reused), `RecurringRule.amountCents` (required
  integer, minimum 1), `RecurringRule.frequency` (required enum `weekly`/`monthly`/
  `yearly`), `RecurringRule.startDate` (required date, immutable after creation),
  `RecurringRule.endDate` (optional date), `RecurringRule.note` (optional string),
  `RecurringRule.active` (required boolean, default `true`), `RecurringRule.lastGeneratedUntil`
  (optional date, internal cursor), `RecurringRule.version` (required integer, default `1`),
  `RecurringRule.createdAt`/`RecurringRule.updatedAt` (timestamps); also add the nullable
  `Transaction.recurringRuleId` reference (`onDelete: SetNull`) with a unique index on
  `(recurringRuleId, date)` (data-model.md) — then run the migration (depends on T001)
- [X] T003 [P] Implement shared zod request-validation schemas enforcing
  `RecurringRule.amountCents` minimum 1, that `RecurringRule.category` belongs to the subset
  valid for `RecurringRule.type`, and that `RecurringRule.endDate` is not before
  `RecurringRule.startDate` in
  `backend/src/modules/recurring-rules/recurring-rules.validation.ts`
- [X] T004 [P] Implement the occurrence date-stepping utility (research.md "Computing
  occurrence dates") covering `RecurringRule.frequency` values `weekly` (+7 days), `monthly`
  (same day-of-month, clamped to the last valid day per FR-012), and `yearly` (same
  month/day, clamped from Feb 29 to Feb 28 per FR-012) in
  `backend/src/modules/recurring-rules/occurrence-dates.ts`
- [X] T005 Implement the idempotent catch-up generation service
  `generateDueTransactions(rule, today)` per data-model.md's Generation Algorithm — steps
  from `RecurringRule.lastGeneratedUntil` (or `RecurringRule.startDate` if unset) up to
  `today`, respecting `RecurringRule.endDate` when set, inserts one `Transaction` per
  collected date via `createMany({ skipDuplicates: true })` with `recurringRuleId` and
  `recordedByUserId` set, and advances `RecurringRule.lastGeneratedUntil` — in
  `backend/src/modules/recurring-rules/generation.service.ts` (depends on T002, T004)

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Define a recurring rule (Priority: P1) 🎯 MVP

**Goal**: A member of a foyer defines a recurring charge or income once, and it
automatically generates real transactions for every elapsed occurrence, with no manual
re-entry.

**Independent Test**: Define one monthly recurring expense with a start date in the past;
confirm a real transaction already exists for every elapsed occurrence since the start
date.

### Tests for User Story 1

- [X] T006 [P] [US1] Contract test for `POST /api/foyers/{foyerId}/recurring-rules` in
  `backend/tests/contract/recurring-rules.create.test.ts`
- [X] T007 [P] [US1] Integration test: defining a rule whose start date has already passed
  immediately generates a transaction for every elapsed occurrence, each attributed to the
  foyer and flagged with its originating rule (spec US1 scenarios 1–2) in
  `backend/tests/integration/create-recurring-rule.test.ts`
- [X] T008 [P] [US1] Integration test: defining a rule with a zero/negative amount, or a
  category that doesn't belong to the given type, is rejected (spec US1 scenario 3) in
  `backend/tests/integration/create-recurring-rule-validation.test.ts`
- [X] T009 [P] [US1] Unit test for the occurrence date-stepping utility, including
  end-of-month clamping (a rule starting the 31st generates its February occurrence on the
  28th/29th) and leap-year clamping (FR-012) in
  `backend/tests/unit/occurrence-dates.test.ts`
- [X] T010 [P] [US1] Unit test for `generateDueTransactions`: running it twice for the same
  rule and `today` produces no duplicate transactions, and a rule with no due occurrences
  since its last pass performs no inserts (FR-004) in
  `backend/tests/unit/generation.test.ts`

### Implementation for User Story 1

- [X] T011 [US1] Implement `createRecurringRule(foyerId, createdByUserId, { type, category,
  amountCents, frequency, startDate, endDate?, note? })` in
  `backend/src/modules/recurring-rules/recurring-rules.service.ts`: insert with
  `RecurringRule.active` defaulting to `true`, `RecurringRule.version` defaulting to `1`,
  `RecurringRule.lastGeneratedUntil` unset, then immediately invoke
  `generateDueTransactions` so elapsed occurrences exist before the response is returned
  (depends on T003, T005)
- [X] T012 [US1] Implement `POST /api/foyers/{foyerId}/recurring-rules` in
  `backend/src/modules/recurring-rules/recurring-rules.routes.ts`, gated by the existing
  `requireFoyerMember` middleware, and mount the router in `backend/src/app.ts` (depends on
  T011)
- [X] T013 [P] [US1] Implement the recurring-rule create/edit form (type, category, amount,
  frequency, start date, optional end date, optional note) in
  `frontend/src/components/RecurringRuleForm.tsx`, reusing `CATEGORIES_BY_TYPE`/
  `CATEGORY_LABELS` from `frontend/src/services/transactionsApi.ts`
- [X] T014 [P] [US1] Implement `recurringRulesApi.create()` in
  `frontend/src/services/recurringRulesApi.ts`
- [X] T015 [US1] Implement the `RecurringRulesList` page wiring the create form to `POST`
  in `frontend/src/pages/RecurringRulesList.tsx` (depends on T013, T014)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - View the foyer's recurring rules (Priority: P2)

**Goal**: Any member of a foyer reviews every recurring rule defined for that foyer, active
or deactivated, with each active rule's next scheduled occurrence.

**Independent Test**: Define two or three recurring rules with different frequencies;
confirm each appears in the list with its correct details and next-occurrence date.

### Tests for User Story 2

- [X] T016 [P] [US2] Contract test for `GET /api/foyers/{foyerId}/recurring-rules` in
  `backend/tests/contract/recurring-rules.list.test.ts`
- [X] T017 [P] [US2] Integration test: listing triggers catch-up generation first, and
  shows every rule with its correct next-occurrence date while active and `null` once
  deactivated (spec US2 scenarios 1–2) in
  `backend/tests/integration/list-recurring-rules.test.ts`
- [X] T018 [P] [US2] Integration test: a non-member of the foyer is rejected from viewing
  its recurring rules (FR-010) in
  `backend/tests/integration/recurring-rules-foyer-scoping.test.ts`
- [X] T019 [P] [US2] Integration test: viewing the foyer's transaction list (the existing
  `GET /api/foyers/{foyerId}/transactions` from Transaction Tracking) also triggers
  catch-up generation for that foyer's active rules (FR-004) in
  `backend/tests/integration/transactions-trigger-generation.test.ts`

### Implementation for User Story 2

- [X] T020 [US2] Implement `listRecurringRules(foyerId)` in
  `backend/src/modules/recurring-rules/recurring-rules.service.ts`: run
  `generateDueTransactions` for every active rule first, then return every rule with a
  computed `nextOccurrenceDate` (one period after `RecurringRule.lastGeneratedUntil`, or
  `RecurringRule.startDate` if never generated; `null` when `RecurringRule.active` is
  `false`) (depends on T005)
- [X] T021 [US2] Implement `GET /api/foyers/{foyerId}/recurring-rules` in
  `backend/src/modules/recurring-rules/recurring-rules.routes.ts` (depends on T020)
- [X] T022 [US2] Add a call to `generateDueTransactions` for the foyer's active rules at the
  top of the existing `listTransactions` and `recordTransaction` handlers in
  `backend/src/modules/transactions/transactions.service.ts` (plan.md's cross-module
  touch-point) (depends on T005)
- [X] T023 [P] [US2] Implement `RecurringRuleRow` (type, category, amount, frequency, next
  occurrence, active/deactivated status — text label, never color alone, per Constitution
  IV) in `frontend/src/components/RecurringRuleRow.tsx`
- [X] T024 [P] [US2] Implement `recurringRulesApi.list()` in
  `frontend/src/services/recurringRulesApi.ts`
- [X] T025 [US2] Wire the recurring-rules list into `RecurringRulesList.tsx` (depends on
  T023, T024, T015)

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Edit a recurring rule (Priority: P3)

**Goal**: A member corrects a recurring rule's amount, category, or frequency, with future
occurrences reflecting the correction while already-generated transactions stay untouched.

**Independent Test**: Edit an existing recurring rule's amount; confirm the next
transaction it generates uses the new amount, while transactions it already generated
before the edit are unaffected.

### Tests for User Story 3

- [X] T026 [P] [US3] Contract test for `PATCH
  /api/foyers/{foyerId}/recurring-rules/{ruleId}` in
  `backend/tests/contract/recurring-rules.edit.test.ts`
- [X] T027 [P] [US3] Integration test: editing a rule's amount, category, or frequency
  applies only to occurrences generated from then on, leaving transactions it already
  generated completely unchanged (spec US3 scenarios 1–2) in
  `backend/tests/integration/edit-recurring-rule.test.ts`
- [X] T028 [P] [US3] Integration test: an edit using a stale `RecurringRule.version` is
  rejected with a conflict instead of applied (FR-013) in
  `backend/tests/integration/recurring-rule-conflict.test.ts`

### Implementation for User Story 3

- [X] T029 [US3] Implement `editRecurringRule(foyerId, ruleId, changes, expectedVersion)` in
  `backend/src/modules/recurring-rules/recurring-rules.service.ts`: a conditional update
  matching `RecurringRule.version`, incrementing it and refreshing
  `RecurringRule.updatedAt` on success, never touching `RecurringRule.lastGeneratedUntil`
  or any already-generated transaction, and throwing a 409 when zero rows match
  (data-model.md) (depends on T003, T011)
- [X] T030 [US3] Implement `PATCH /api/foyers/{foyerId}/recurring-rules/{ruleId}` in
  `backend/src/modules/recurring-rules/recurring-rules.routes.ts` (depends on T029)
- [X] T031 [P] [US3] Implement the edit action, reusing `RecurringRuleForm` and surfacing
  the conflict error when it occurs, in `frontend/src/pages/RecurringRulesList.tsx`
  (depends on T013)
- [X] T032 [P] [US3] Implement `recurringRulesApi.update()` in
  `frontend/src/services/recurringRulesApi.ts` (depends on T014)

**Checkpoint**: User Stories 1, 2, and 3 all work independently.

---

## Phase 6: User Story 4 - Stop a recurring rule (Priority: P4)

**Goal**: A member deactivates a rule that no longer applies, reactivates one if needed, or
permanently deletes a rule created in error — in every case leaving already-generated
transactions in the foyer's history.

**Independent Test**: Deactivate an active rule and confirm no further transactions are
generated for it while previously generated ones remain; delete a rule and confirm it no
longer appears in the list while its transactions survive.

### Tests for User Story 4

- [X] T033 [P] [US4] Contract test for `PATCH
  /api/foyers/{foyerId}/recurring-rules/{ruleId}/active` and `DELETE
  /api/foyers/{foyerId}/recurring-rules/{ruleId}` in
  `backend/tests/contract/recurring-rules.stop.test.ts`
- [X] T034 [P] [US4] Integration test: deactivating a rule stops further generation,
  reactivating resumes generation going forward only (no retroactive catch-up for the
  deactivated period), and deleting a rule removes it from the list while its already-
  generated transactions remain with `Transaction.recurringRuleId` cleared (spec US4
  scenarios 1–3) in `backend/tests/integration/stop-recurring-rule.test.ts`
- [X] T035 [P] [US4] Integration test: deactivating, reactivating, or deleting with a stale
  `RecurringRule.version` is rejected with a conflict (spec US4 scenario 4, FR-013) in
  `backend/tests/integration/recurring-rule-stop-conflict.test.ts`

### Implementation for User Story 4

- [X] T036 [US4] Implement `setActive(foyerId, ruleId, active, expectedVersion)` in
  `backend/src/modules/recurring-rules/recurring-rules.service.ts`, reusing T029's
  version-conditional pattern to toggle `RecurringRule.active` without altering
  `RecurringRule.lastGeneratedUntil` (depends on T029)
- [X] T037 [US4] Implement `deleteRecurringRule(foyerId, ruleId, expectedVersion)` in
  `backend/src/modules/recurring-rules/recurring-rules.service.ts`: a conditional delete
  matching `RecurringRule.version`, throwing a 409 when zero rows match; relies on
  `Transaction.recurringRuleId`'s `onDelete: SetNull` to preserve already-generated
  transactions (data-model.md) (depends on T029)
- [X] T038 [US4] Implement `PATCH /api/foyers/{foyerId}/recurring-rules/{ruleId}/active` and
  `DELETE /api/foyers/{foyerId}/recurring-rules/{ruleId}` in
  `backend/src/modules/recurring-rules/recurring-rules.routes.ts` (depends on T036, T037)
- [X] T039 [P] [US4] Implement deactivate/reactivate/delete actions into
  `RecurringRuleRow` and `RecurringRulesList` (depends on T023, T025)

**Checkpoint**: All four user stories work independently.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T040 [P] Check WCAG 2.2 AA contrast and keyboard navigation on `RecurringRulesList`,
  `RecurringRuleForm`, and `RecurringRuleRow` per Constitution IV
- [X] T041 [P] Add unit tests for `RecurringRule.amountCents` validation and category/type
  matching in `backend/tests/unit/recurring-rule-validation.test.ts`
- [X] T042 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T043 [P] Update `README.md` with any new setup/run notes for this feature (likely
  none, since no new dependency or environment variable is introduced)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–6)**: All depend on Foundational completion; otherwise
  independent of each other in principle, though US2–US4 all extend the same
  `recurring-rules.service.ts` and `recurring-rules.routes.ts` files that US1 creates, so in
  practice US1 should land first and the others proceed sequentially (or with care to avoid
  touching the same lines concurrently); US2's T022 also touches the existing
  `transactions.service.ts` from Transaction Tracking
- **Polish (Phase 7)**: Depends on all four user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Service functions before routes before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Foundational tasks T003–T004 (marked [P]) can run in parallel once T002 is done; T005
  depends on both
- Within a story, [P] tasks touch different files and can be done in parallel (e.g., all
  test tasks per story, or the frontend component/service pair)
- Across stories, the test tasks per story can be drafted in parallel ahead of their own
  implementation tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for POST /api/foyers/{foyerId}/recurring-rules in backend/tests/contract/recurring-rules.create.test.ts"
Task: "Integration test for creating a rule with a past start date in backend/tests/integration/create-recurring-rule.test.ts"
Task: "Integration test for amount/category validation in backend/tests/integration/create-recurring-rule-validation.test.ts"
Task: "Unit test for occurrence date-stepping in backend/tests/unit/occurrence-dates.test.ts"
Task: "Unit test for idempotent generation in backend/tests/unit/generation.test.ts"

# Frontend scaffolding together (after the backend endpoint exists):
Task: "Implement RecurringRuleForm in frontend/src/components/RecurringRuleForm.tsx"
Task: "Implement recurringRulesApi.create() in frontend/src/services/recurringRulesApi.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: defining a recurring rule with a past start date immediately
   produces every elapsed transaction
5. Demo if ready — note that without US2, there's no way to see the list of rules yet, only
   their generated transactions via Transaction Tracking's own list

### Incremental Delivery

1. Setup + Foundational → generation engine ready
2. + US1 → define a rule and watch it generate its backlog (MVP)
3. + US2 → the household can see what automation is set up and when it fires next
4. + US3 → a rent increase or price change can be corrected without losing history
5. + US4 → a cancelled subscription can be stopped, or a mistaken rule undone, safely under
   concurrent edits
6. + Polish → accessibility check, unit tests, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every constrained field in data-model.md (`RecurringRule.foyerId`,
  `RecurringRule.createdByUserId`, `RecurringRule.type`, `RecurringRule.category`,
  `RecurringRule.amountCents`, `RecurringRule.frequency`, `RecurringRule.startDate`,
  `RecurringRule.endDate`, `RecurringRule.note`, `RecurringRule.active`,
  `RecurringRule.lastGeneratedUntil`, `RecurringRule.version`, `RecurringRule.createdAt`,
  `RecurringRule.updatedAt`, `Transaction.recurringRuleId`) is cited in at least one task
  above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
