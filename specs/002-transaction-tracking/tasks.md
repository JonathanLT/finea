---

description: "Task list for the Transaction Tracking feature"
---

# Tasks: Transaction Tracking

**Input**: Design documents from `/specs/002-transaction-tracking/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching money math (Principle I) or foyer/member
scoping (Principle III), which this entire feature is.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P4) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US4)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/`, `backend/tests/`, `backend/prisma/` and
`frontend/src/`, `frontend/tests/` — this feature adds a `transactions` module alongside the
existing `auth`/`foyers`/`members`/`invitations` modules; no new sub-project or dependency.

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's own module, reusing the existing project as-is

- [X] T001 Create the `backend/src/modules/transactions/` module directory and the
  `frontend/src/pages/TransactionsList.tsx` / `frontend/src/components/` entries per
  plan.md's Project Structure (no new dependency or sub-project is introduced)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add the `Transaction` model and `TransactionType`/`TransactionCategory` enums to
  `backend/prisma/schema.prisma` per data-model.md — `Transaction.foyerId` and
  `Transaction.recordedByUserId` (required references), `Transaction.type` (required enum
  `expense`/`income`), `Transaction.category` (required enum, 8 values), `Transaction.amountCents`
  (required integer, minimum 1), `Transaction.date` (required date), `Transaction.note`
  (optional string), `Transaction.verified` (required boolean, default `false`),
  `Transaction.version` (required integer, default `1`), `Transaction.createdAt` and
  `Transaction.updatedAt` (timestamps) — then run the migration (depends on T001)
- [X] T003 [P] Implement shared zod request-validation schemas enforcing
  `Transaction.amountCents` minimum 1 and that `Transaction.category` belongs to the subset
  valid for `Transaction.type` (data-model.md Category table) in
  `backend/src/modules/transactions/transactions.validation.ts`
- [X] T004 [P] Implement the EUR centime-to-display formatting helper (research.md "Monetary
  amount representation") in `frontend/src/lib/currency.ts`

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Record a transaction (Priority: P1) 🎯 MVP

**Goal**: A member of a foyer records an expense or income with an amount, category, and
date, and it becomes part of the foyer's shared history.

**Independent Test**: Record one expense and one income; verify both appear, correctly
attributed and unverified, in the foyer's transaction list.

### Tests for User Story 1

- [X] T005 [P] [US1] Contract test for `POST /api/foyers/{foyerId}/transactions` in
  `backend/tests/contract/transactions.record.test.ts`
- [X] T006 [P] [US1] Integration test: a member records an expense and an income, each
  correctly attributed and appearing unverified (spec US1 scenarios 1–2) in
  `backend/tests/integration/record-transaction.test.ts`
- [X] T007 [P] [US1] Integration test: recording a zero/negative amount, or a category that
  doesn't belong to the given type, is rejected (spec US1 scenario 3, FR-001) in
  `backend/tests/integration/record-transaction-validation.test.ts`

### Implementation for User Story 1

- [X] T008 [US1] Implement `recordTransaction(foyerId, recordedByUserId, { type, category,
  amountCents, date, note })` in `backend/src/modules/transactions/transactions.service.ts`:
  insert with `Transaction.verified` defaulting to `false`, `Transaction.version` defaulting
  to `1`, and `Transaction.createdAt`/`Transaction.updatedAt` set on creation (data-model.md)
  (depends on T002, T003)
- [X] T009 [US1] Implement `POST /api/foyers/{foyerId}/transactions` in
  `backend/src/modules/transactions/transactions.routes.ts`, gated by the existing
  `requireFoyerMember` middleware, and mount the router in `backend/src/app.ts` (depends on
  T008)
- [X] T010 [P] [US1] Implement the transaction-record form (amount, type, category, date,
  note) in `frontend/src/components/TransactionForm.tsx`
- [X] T011 [P] [US1] Implement `transactionsApi.record()` in
  `frontend/src/services/transactionsApi.ts`
- [X] T012 [US1] Implement the `TransactionsList` page wiring the record form to `POST` and
  showing newly recorded transactions in `frontend/src/pages/TransactionsList.tsx` (depends
  on T010, T011)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - View and filter the foyer's transaction history (Priority: P2)

**Goal**: Any member of a foyer reviews every transaction recorded by any member, narrowed
by type, category, or date range.

**Independent Test**: With several transactions already recorded, filter by type, by
category, and by date range in turn, confirming only matching transactions show each time.

### Tests for User Story 2

- [X] T013 [P] [US2] Contract test for `GET /api/foyers/{foyerId}/transactions` with
  `type`/`category`/`dateFrom`/`dateTo` query parameters in
  `backend/tests/contract/transactions.list.test.ts`
- [X] T014 [P] [US2] Integration test: any member sees every transaction recorded by any
  member of the foyer, and the type/category/date-range filters each narrow results
  correctly (spec US2 scenarios 1–4) in `backend/tests/integration/filter-transactions.test.ts`
- [X] T015 [P] [US2] Integration test: a non-member of the foyer is rejected from viewing its
  transaction list (FR-010) in `backend/tests/integration/transactions-foyer-scoping.test.ts`

### Implementation for User Story 2

- [X] T016 [US2] Implement `listTransactions(foyerId, { type?, category?, dateFrom?,
  dateTo? })` in `backend/src/modules/transactions/transactions.service.ts`, filtering on
  `Transaction.type`, `Transaction.category`, and `Transaction.date` (data-model.md)
  (depends on T002)
- [X] T017 [US2] Implement `GET /api/foyers/{foyerId}/transactions` with zod-validated query
  parameters in `backend/src/modules/transactions/transactions.routes.ts` (depends on T016)
- [X] T018 [P] [US2] Implement `TransactionRow` (amount, type, category, date, note, and
  verified status) in `frontend/src/components/TransactionRow.tsx`
- [X] T019 [P] [US2] Implement `transactionsApi.list(filters)` in
  `frontend/src/services/transactionsApi.ts`
- [X] T020 [US2] Wire the filterable transaction list (type/category/date-range controls)
  into `frontend/src/pages/TransactionsList.tsx` (depends on T018, T019, T012)

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Edit or delete a transaction (Priority: P3)

**Goal**: Any member of a foyer corrects or removes a transaction, with a stale edit/delete
rejected as a conflict rather than silently overwriting someone else's newer change.

**Independent Test**: Edit an existing transaction's fields and confirm the change is
reflected everywhere; delete a different transaction and confirm it disappears for everyone;
retry a stale edit/delete and confirm it is rejected as a conflict.

### Tests for User Story 3

- [X] T021 [P] [US3] Contract test for `PATCH` and `DELETE
  /api/foyers/{foyerId}/transactions/{transactionId}` in
  `backend/tests/contract/transactions.edit-delete.test.ts`
- [X] T022 [P] [US3] Integration test: any member edits or deletes a transaction regardless
  of who recorded it, and a non-member is rejected (spec US3 scenarios 1–3) in
  `backend/tests/integration/edit-delete-transaction.test.ts`
- [X] T023 [P] [US3] Integration test: an edit or delete using a stale `Transaction.version`
  is rejected with a conflict instead of applied (spec US3 scenario 4, FR-012) in
  `backend/tests/integration/transaction-conflict.test.ts`

### Implementation for User Story 3

- [X] T024 [US3] Implement `editTransaction(foyerId, transactionId, changes,
  expectedVersion)` in `backend/src/modules/transactions/transactions.service.ts`: a
  conditional update matching `Transaction.version`, incrementing it and refreshing
  `Transaction.updatedAt` on success, and throwing a 409 when zero rows match (data-model.md)
  (depends on T008)
- [X] T025 [US3] Implement `deleteTransaction(foyerId, transactionId, expectedVersion)` in
  `backend/src/modules/transactions/transactions.service.ts`: a conditional delete matching
  `Transaction.version`, throwing a 409 when zero rows match (data-model.md) (depends on
  T008)
- [X] T026 [US3] Implement `PATCH` and `DELETE
  /api/foyers/{foyerId}/transactions/{transactionId}` in
  `backend/src/modules/transactions/transactions.routes.ts` (depends on T024, T025)
- [X] T027 [P] [US3] Implement edit and delete actions, reusing `TransactionForm` for edit
  and surfacing the conflict error when it occurs, in
  `frontend/src/pages/TransactionsList.tsx` (depends on T010)
- [X] T028 [P] [US3] Implement `transactionsApi.update()` and `transactionsApi.remove()` in
  `frontend/src/services/transactionsApi.ts` (depends on T011)

**Checkpoint**: User Stories 1, 2, and 3 all work independently.

---

## Phase 6: User Story 4 - Mark a transaction as verified (Priority: P4)

**Goal**: Any member of a foyer marks a transaction verified once confirmed correct, or
removes that mark, with the same stale-version conflict protection as editing.

**Independent Test**: Mark an unverified transaction verified and confirm its status changes
visibly; remove the mark and confirm it reverts; retry with a stale version and confirm it
is rejected as a conflict.

### Tests for User Story 4

- [X] T029 [P] [US4] Contract test for `PATCH
  /api/foyers/{foyerId}/transactions/{transactionId}/verified` in
  `backend/tests/contract/transactions.verify.test.ts`
- [X] T030 [P] [US4] Integration test: any member marks a transaction verified and then
  un-verified, and a stale version is rejected with a conflict (spec US4 scenarios 1–2,
  FR-012) in `backend/tests/integration/verify-transaction.test.ts`

### Implementation for User Story 4

- [X] T031 [US4] Implement `setVerified(foyerId, transactionId, verified, expectedVersion)`
  in `backend/src/modules/transactions/transactions.service.ts`, reusing T024's
  version-conditional pattern to update `Transaction.verified` and increment
  `Transaction.version` (data-model.md) (depends on T024)
- [X] T032 [US4] Implement `PATCH
  /api/foyers/{foyerId}/transactions/{transactionId}/verified` in
  `backend/src/modules/transactions/transactions.routes.ts` (depends on T031)
- [X] T033 [P] [US4] Implement `VerifiedBadge` — a text/icon label, never color alone
  (Constitution IV) — in `frontend/src/components/VerifiedBadge.tsx`
- [X] T034 [US4] Wire the verify/un-verify toggle into `TransactionRow` and
  `TransactionsList` in `frontend/src/components/TransactionRow.tsx`,
  `frontend/src/pages/TransactionsList.tsx` (depends on T033, T018)

**Checkpoint**: All four user stories work independently.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T035 [P] Check WCAG 2.2 AA contrast and keyboard navigation on `TransactionsList`,
  `TransactionForm`, and `VerifiedBadge` per Constitution IV
- [X] T036 [P] Add unit tests for amount validation and category/type matching in
  `backend/tests/unit/transaction-validation.test.ts`
- [X] T037 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T038 [P] Update `README.md` with any new setup/run notes for this feature (likely none,
  since no new dependency or environment variable is introduced)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–6)**: All depend on Foundational completion; otherwise
  independent of each other in principle, though US2–US4 all extend the same
  `transactions.service.ts` and `transactions.routes.ts` files that US1 creates, so in
  practice US1 should land first and the others proceed sequentially (or with care to avoid
  touching the same lines concurrently)
- **Polish (Phase 7)**: Depends on all four user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Service functions before routes before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Foundational tasks T003–T004 (marked [P]) can run in parallel once T002 is done
- Within a story, [P] tasks touch different files and can be done in parallel (e.g., all
  three test tasks per story, or the frontend component/service pair)
- Across stories, the three test tasks per story can be drafted in parallel ahead of their
  own implementation tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for POST /api/foyers/{foyerId}/transactions in backend/tests/contract/transactions.record.test.ts"
Task: "Integration test for recording an expense and an income in backend/tests/integration/record-transaction.test.ts"
Task: "Integration test for amount/category validation in backend/tests/integration/record-transaction-validation.test.ts"

# Frontend scaffolding together (after the backend endpoint exists):
Task: "Implement TransactionForm in frontend/src/components/TransactionForm.tsx"
Task: "Implement transactionsApi.record() in frontend/src/services/transactionsApi.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: a member can record an expense and an income and see them listed
5. Demo if ready — note that without US2, there's no filtering yet, just the raw list

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. + US1 → record a transaction (MVP)
3. + US2 → the household can actually review its shared history
4. + US3 → mistakes can be corrected, safely under concurrent edits
5. + US4 → verified status closes the loop before balances/projections build on this data
6. + Polish → accessibility check, unit tests, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every constrained field in data-model.md (`Transaction.foyerId`,
  `Transaction.recordedByUserId`, `Transaction.type`, `Transaction.category`,
  `Transaction.amountCents`, `Transaction.date`, `Transaction.note`, `Transaction.verified`,
  `Transaction.version`, `Transaction.createdAt`, `Transaction.updatedAt`) is cited in at
  least one task above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
