---

description: "Task list for the Filtered Row Count on Transaction Lists feature"
---

# Tasks: Filtered Row Count on Transaction Lists

**Input**: Design documents from `/specs/009-filtered-transaction-count/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml,
quickstart.md

**Tests**: Included. The new endpoint is a foyer-scoped data-access path (Constitution
Principle III), and this project's existing convention covers every transactions endpoint
with a contract test plus an integration test.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P3) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US3)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/modules/transactions/`, `backend/tests/`, and
`frontend/src/`. This feature adds no new module, page, or dependency — one new backend
route inside the existing `transactions` module, and the existing shared
`TransactionsList.tsx` (already serving "Transactions", "Dépenses", and "Revenus") gains the
count.

---

## Phase 1: Setup

No setup tasks are needed — this feature adds no new dependency, migration, or project
scaffold (plan.md Technical Context). Proceed directly to Phase 2.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared filter helper and the count endpoint every user story builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T001 [P] Extract the `where` object currently built inline inside `listTransactions`
  (from `type`, `category`, `dateFrom`/`dateTo`, `q`) into a `buildTransactionWhere(foyerId,
  filters)` helper in `backend/src/modules/transactions/transactions.service.ts`, and have
  `listTransactions` call it — no behavior change to the existing list endpoint
  (research.md #2)
- [X] T002 Implement `countTransactions(foyerId, filters)` in
  `backend/src/modules/transactions/transactions.service.ts`, calling
  `prisma.transaction.count({ where: buildTransactionWhere(foyerId, filters) })` and
  returning the derived `count` field (data-model.md) — accepts the same `type`,
  `category`, `dateFrom`, `dateTo`, `q` filters as the list, never `limit`/`offset` (depends
  on T001)
- [X] T003 Add `GET /:foyerId/transactions/count` to
  `backend/src/modules/transactions/transactions.routes.ts`, validated by a query schema
  reusing `listQuerySchema`'s filter fields minus `limit`/`offset`, guarded by the existing
  `requireAuth` + `requireFoyerMember` middleware (Constitution Principle III), wired to
  `countTransactions` and responding `{ count }` per contracts/api.yaml (depends on T002)
- [X] T004 [P] Add `transactionsApi.count(foyerId, filters)` to
  `frontend/src/services/transactionsApi.ts`, reusing `TransactionFilters` minus
  `limit`/`offset`, calling `GET /foyers/:foyerId/transactions/count` per
  contracts/api.yaml

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - See how many transactions match the current filters (Priority: P1) 🎯 MVP

**Goal**: Each of the "Transactions", "Dépenses", and "Revenus" pages displays the exact
total number of transactions in its scope, including every matching row beyond what has
loaded on screen so far.

**Independent Test**: Open each of the three pages on a foyer with more transactions than
one infinite-scroll page (>50) and confirm the displayed count equals the true total for
that page's scope (all movements / expenses only / income only), not just the rows loaded.

### Tests for User Story 1

- [X] T005 [P] [US1] Contract test for `GET /foyers/{foyerId}/transactions/count` (`{
  count }` shape with no filters and with `type`; `403` for a non-member) in
  `backend/tests/contract/transactions.count.test.ts`
- [X] T006 [P] [US1] Integration test: count with no filter equals the foyer's total
  transaction count; with `type=expense`/`type=income` equals only that type's total; a
  foyer with more than 50 matching transactions still returns the exact total (not capped
  at a page); a count request never includes another foyer's transactions (spec US1
  scenarios 1–4, FR-001–FR-003, Constitution Principle III) in
  `backend/tests/integration/filter-transactions-count.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] In `frontend/src/pages/TransactionsList.tsx`, add a `count` state and
  fetch it via `transactionsApi.count()` from the existing filter-dependency `useEffect`
  (same `[foyer.id, type, category, dateFrom, dateTo, debouncedQuery]` dependencies already
  used to fetch the first page), alongside the existing `fetchPage(0)` call (research.md
  #3) (depends on T004)
- [X] T008 [US1] Display the count as a small secondary text line above the list in
  `frontend/src/pages/TransactionsList.tsx`, reusing the existing `text-slate-blue`
  secondary-text style and the app's locale number formatting (Edge Cases: large counts),
  rendered only once `count` has successfully loaded (Edge Cases: no flashing wrong/partial
  number while the first page is still loading) (depends on T007)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - Count updates as filters change (Priority: P2)

**Goal**: The displayed count always describes every filter currently applied together
(search text, type, category, date range), including dropping to `0` when nothing matches.

**Independent Test**: Apply a category and date range known to exclude some transactions
and confirm the displayed count drops to the true matching number; clear the filters and
confirm it returns to the total; apply filters matching nothing and confirm the count reads
`0` alongside the existing empty-state message.

### Tests for User Story 2

- [X] T009 [P] [US2] Integration test: count narrows correctly when `category`,
  `dateFrom`/`dateTo`, and `q` are combined with `type`, and returns `0` when no
  transaction matches every active filter together (spec US2 scenarios 1–3, FR-004,
  FR-007) in `backend/tests/integration/filter-transactions-count.test.ts` (extends T006)

### Implementation for User Story 2

No implementation task: research.md #3 already has the frontend fetch the count from the
same filter-dependency effect used for the rows (T007), and T001/T002 already build the
count from every filter the list itself supports — every filter change in US2's acceptance
scenarios already updates the count with no separate code path needed.

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Count stays correct as transactions change (Priority: P3)

**Goal**: After the viewing member records, edits, or deletes a transaction, the displayed
count reflects that change immediately, with no manual reload.

**Independent Test**: Note the displayed count, record a transaction matching the active
filters, and confirm the count increases by one with no reload; edit a transaction so it no
longer matches the active filter and confirm the count decreases by one; delete a matching
transaction and confirm the count decreases by one.

### Tests for User Story 3

- [X] T010 [P] [US3] Integration test: `GET .../transactions/count` reflects a transaction
  recorded, edited out of the active filter, or deleted immediately afterward, for the
  same filters (spec US3 scenarios 1–3, FR-006) in
  `backend/tests/integration/filter-transactions-count.test.ts` (extends T009)
- [X] T011 [P] [US3] Unit test: after `reload()` runs (triggered by record/edit/delete/
  verify), the displayed count updates to a freshly fetched value with no manual reload
  (spec US3 scenarios 1–3) in `frontend/tests/unit/TransactionsList.test.tsx` (new test
  file for this page)

### Implementation for User Story 3

- [X] T012 [US3] Extend `reload()` in `frontend/src/pages/TransactionsList.tsx` to also
  re-fetch the count via `transactionsApi.count()` with the currently active filters,
  alongside its existing re-fetch of the first page (research.md #4, FR-006) (depends on
  T007)

**Checkpoint**: All three user stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T013 [P] In `frontend/src/pages/TransactionsList.tsx`, when the count request fails
  while the rows request succeeds, leave the count out entirely (not `0`, not a second
  error banner) — the existing single `role="alert"` error slot stays reserved for the rows
  request (research.md #5, Edge Cases) (depends on T008) — implemented together with T007's
  `.catch(() => undefined)` on both `fetchCount()` call sites
- [X] T014 [P] Check WCAG 2.2 AA contrast of the new count text per Constitution Principle
  IV (plain text, no color-only meaning, no new interactive element) — `text-slate-blue`
  (#42566A) on white/ivory measures ~7.2–7.6:1, above the 4.5:1 AA minimum for normal text
- [X] T015 Run every quickstart.md validation scenario end-to-end against a local dev
  environment — verified in the browser against the seeded "Famille Martin" foyer: totals
  match exactly across Transactions/Dépenses/Revenus (370 = 314 + 56), a combined
  category+date+search filter narrows the count, an impossible filter reads `0` with the
  existing empty-state message, and recording a new transaction increments the count live
  with no reload

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: None — no tasks.
- **Foundational (Phase 2)**: BLOCKS all user stories — the count endpoint and its shared
  filter helper are a single piece of shared infrastructure every story reads from.
- **User Stories (Phase 3–5)**: All depend on Foundational completion. US2 (Phase 4) needs
  no new code beyond Foundational + US1's frontend wiring — it only adds a test. US3
  (Phase 5) depends on US1 having wired the count fetch (T007) before extending `reload()`.
- **Polish (Phase 6)**: Depends on all three user stories being complete.

### Within Each User Story

- Tests are written first and must fail before implementation.
- Shared helper/endpoint (Foundational) before frontend fetch before frontend display.
- Story complete and checkpointed before moving to the next priority.

### Parallel Opportunities

- T001 and T004 can start in parallel (backend helper extraction vs. frontend API client,
  different files).
- Within Phase 3, T005 and T006 (different test files/concerns) can be drafted in
  parallel ahead of T007–T008.
- T013 and T014 (Polish) touch different concerns and can run in parallel once T008/T012
  are done.

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for GET transactions/count in backend/tests/contract/transactions.count.test.ts"
Task: "Integration test for count scoping and totals in backend/tests/integration/filter-transactions-count.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup (none)
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: each of the three pages shows the correct total count for its
   scope, including when more rows match than have loaded on screen
5. Demo if ready — filter changes (US2) and own-action updates (US3) aren't wired to the
   count yet, so it will look static against the Setup/Foundational baseline until those
   land

### Incremental Delivery

1. Setup (none) + Foundational → count endpoint and frontend API client ready
2. + US1 → every list page shows its correct total count (MVP)
3. + US2 → confirmed, by test, that combined filters (already supported by Foundational)
   narrow the count correctly
4. + US3 → the count updates immediately after the viewing member's own changes
5. + Polish → failed-fetch handling, accessibility check, quickstart validation

---

## Notes

- `[P]` tasks touch different files and have no dependency on an incomplete task
- `[Story]` labels trace each task back to its spec.md user story
- The one field defined in data-model.md, `count`, is cited in T002 (computation) and T003
  (response shape)
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
