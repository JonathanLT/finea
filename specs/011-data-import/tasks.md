---

description: "Task list for the Import Existing Financial Data feature"
---

# Tasks: Import Existing Financial Data

**Input**: Design documents from `/specs/011-data-import/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching money math (Principle I) or foyer/member
scoping (Principle III), which this entire feature is.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P3) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US5)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Existing web app per plan.md: `backend/src/`, `backend/tests/`, `backend/prisma/` and
`frontend/src/`, `frontend/tests/` — this feature adds an `imports` module alongside the
existing `auth`/`transactions`/`recurring-rules`/`savings-goals` modules; one new backend
dependency (`csv-parse`), no new sub-project.

---

## Phase 1: Setup

**Purpose**: Scaffold this feature's own module, reusing the existing project as-is

- [X] T001 Create the `backend/src/modules/imports/` module directory and the
  `frontend/src/pages/ImportData.tsx` / `frontend/src/components/` / `frontend/src/services/`
  entries per plan.md's Project Structure
- [X] T002 [P] Add `csv-parse` to `backend/package.json` dependencies (research.md #1)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 Add the `ImportBatch` model to `backend/prisma/schema.prisma` per data-model.md —
  `ImportBatch.foyerId` and `ImportBatch.createdByUserId` (required references),
  `ImportBatch.fileName` (required string), `ImportBatch.totalRows`,
  `ImportBatch.importedCount`, `ImportBatch.duplicateCount`, `ImportBatch.problemCount`
  (required integers, minimum 0), `ImportBatch.undoneAt` (optional timestamp),
  `ImportBatch.createdAt` (timestamp) — and add the nullable `Transaction.importBatchId`
  and `RecurringRule.importBatchId` reference columns (`onDelete: SetNull`, matching the
  existing `recurringRuleId` convention) — then run the migration (depends on T001)
- [X] T004 [P] Implement the preview/confirm request-body zod schemas (`fileName`, `csv`,
  optional `declinedRecurringGroupKeys`, contracts/api.yaml) in
  `backend/src/modules/imports/imports.validation.ts`

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Bring past transactions into Finéa (Priority: P1) 🎯 MVP

**Goal**: A foyer's admin uploads a CSV of past transactions and confirms it; every valid
row becomes a real transaction, attributed to the admin, in that foyer.

**Independent Test**: Confirm a CSV with a handful of past transactions into an empty
foyer; verify the dashboard balance and transaction list reflect them exactly as if
entered by hand.

### Tests for User Story 1

- [X] T005 [P] [US1] Contract test for `POST /api/foyers/{foyerId}/imports/confirm` in
  `backend/tests/contract/imports.confirm.test.ts`
- [X] T006 [P] [US1] Integration test: an admin confirms a CSV of past transactions into an
  empty foyer and each becomes a real, non-projected transaction attributed to the admin,
  with the dashboard balance updating accordingly (spec US1 AC1) in
  `backend/tests/integration/import-confirm-basic.test.ts`
- [X] T007 [P] [US1] Integration test: confirming a CSV covering an earlier,
  non-overlapping period into a foyer that already has transactions adds the new ones
  alongside the existing ones unchanged (spec US1 AC2) in
  `backend/tests/integration/import-confirm-additive.test.ts`
- [X] T008 [P] [US1] Integration test: a non-admin member is rejected from confirming an
  import into their own foyer (FR-001, FR-014) in
  `backend/tests/integration/import-admin-only.test.ts`

### Implementation for User Story 1

- [X] T009 [US1] Implement `csv-parser.ts`: RFC 4180–parse the CSV text via `csv-parse`,
  and map each data row to either a validated candidate (using the existing
  `transactionFieldsSchema`/`assertCategoryMatchesType`) or a problem entry carrying its
  1-based row position and a reason (data-model.md Preview/Confirm Algorithm steps 1–2,
  FR-005) in `backend/src/modules/imports/csv-parser.ts` (depends on T002)
- [X] T010 [US1] Implement `confirmImport(foyerId, createdByUserId, { fileName, csv })` in
  `backend/src/modules/imports/imports.service.ts`: parse via `csv-parser.ts`, create the
  `ImportBatch` row and one `Transaction` per valid row with `Transaction.importBatchId`
  and `Transaction.recordedByUserId` set to the importing admin, call the existing
  `link()` for an `epargne` expense naming no goal (research.md #7), and set
  `ImportBatch.importedCount`/`ImportBatch.problemCount` (depends on T003, T004, T009)
- [X] T011 [US1] Implement `POST /api/foyers/{foyerId}/imports/confirm` in
  `backend/src/modules/imports/imports.routes.ts`, gated by `requireAuth` →
  `requireFoyerMember` → `requireFoyerAdmin`, with a route-scoped
  `express.json({ limit: "15mb" })` (research.md #3), and mount `importsRouter` in
  `backend/src/app.ts` (depends on T010)
- [X] T012 [P] [US1] Implement `importsApi.confirm()` in
  `frontend/src/services/importsApi.ts`
- [X] T013 [US1] Implement the file-upload entry point in `frontend/src/pages/ImportData.tsx`
  — reads the selected file via `File.text()`, calls `importsApi.confirm()`, and shows the
  resulting counts (depends on T012)

**Checkpoint**: User Story 1 is fully functional and independently testable (a direct
confirm, without the preview safety step US2 adds).

---

## Phase 4: User Story 2 - Catch problems before anything is saved (Priority: P1)

**Goal**: Before confirming, the admin sees a preview of what will happen — counts, likely
duplicates, and unreadable rows — and cancelling leaves no trace.

**Independent Test**: Preview a file mixing valid rows with unreadable ones and a row
duplicating an existing transaction; confirm the preview calls out each problem/duplicate
row by position and that nothing is saved until confirm is called separately.

### Tests for User Story 2

- [X] T014 [P] [US2] Contract test for `POST /api/foyers/{foyerId}/imports/preview` in
  `backend/tests/contract/imports.preview.test.ts`
- [X] T015 [P] [US2] Integration test: a preview reports accurate counts plus every problem
  row and every likely-duplicate row by position, and nothing is created until confirm is
  called (spec US2 AC1,2,4) in `backend/tests/integration/import-preview.test.ts`
- [X] T016 [P] [US2] Integration test: a row matching an existing transaction's `(type,
  amountCents, date, note)`, or matching an earlier row in the same file, is excluded as a
  duplicate on both preview and confirm (spec US2 AC3, FR-013) in
  `backend/tests/integration/import-duplicate-detection.test.ts`

### Implementation for User Story 2

- [X] T017 [US2] Implement `duplicate-detection.ts`: flag a row as a duplicate when its
  `(type, amountCents, date, note)` matches an existing foyer transaction (fetched once for
  the file's date range) or an earlier row already queued in the same file (research.md #6,
  FR-013) in `backend/src/modules/imports/duplicate-detection.ts`
- [X] T018 [US2] Implement `previewImport(foyerId, { fileName, csv })` in
  `backend/src/modules/imports/imports.service.ts`, reusing `csv-parser.ts` and
  `duplicate-detection.ts` to build the full `ImportPreview` response (contracts/api.yaml)
  without writing anything (depends on T009, T017)
- [X] T019 [US2] Wire duplicate-skipping into `confirmImport` (depends on T010, T017)
- [X] T020 [US2] Implement `POST /api/foyers/{foyerId}/imports/preview` in
  `backend/src/modules/imports/imports.routes.ts` (depends on T018)
- [X] T021 [P] [US2] Implement `ImportPreviewSummary` — counts, problem rows, duplicate
  rows, each labeled with text (never color alone, Constitution IV) — in
  `frontend/src/components/ImportPreviewSummary.tsx`
- [X] T022 [P] [US2] Implement `importsApi.preview()` in
  `frontend/src/services/importsApi.ts` (depends on T012)
- [X] T023 [US2] Rework the upload flow in `ImportData.tsx` to call preview first, show
  `ImportPreviewSummary`, and only call confirm on explicit confirmation, with a cancel
  action that calls neither endpoint again (depends on T013, T021, T022)

**Checkpoint**: User Stories 1 and 2 both work independently — this is the safe, reviewable
MVP.

---

## Phase 5: User Story 3 - Undo an import that turned out to be wrong (Priority: P2)

**Goal**: Every member can see past imports; any admin can undo one, removing everything
it created, after being warned what else that would affect.

**Independent Test**: Complete an import, confirm its transactions exist, undo it as a
different admin than the one who ran it, and confirm everything it created is gone while
the rest of the foyer is untouched.

### Tests for User Story 3

- [X] T024 [P] [US3] Contract test for `GET /api/foyers/{foyerId}/imports`,
  `GET /api/foyers/{foyerId}/imports/{importBatchId}`, and
  `DELETE /api/foyers/{foyerId}/imports/{importBatchId}` in
  `backend/tests/contract/imports.manage.test.ts`
- [X] T025 [P] [US3] Integration test: every member can list past imports and view one's
  detail, including `affected.editedCount`/`verifiedCount`/`linkedGoalEntryCount` (spec
  US3, FR-016) in `backend/tests/integration/import-list-and-detail.test.ts`
- [X] T026 [P] [US3] Integration test: any admin (not only the one who ran it) undoes a
  batch, removing every transaction/recurring rule/goal entry it created while leaving
  other batches and manually-added data untouched, and a non-admin is rejected (spec US3
  AC1-3, FR-007) in `backend/tests/integration/import-undo.test.ts`

### Implementation for User Story 3

- [X] T027 [US3] Implement `listImportBatches(foyerId)` and
  `getImportBatchDetail(foyerId, importBatchId)` in
  `backend/src/modules/imports/imports.service.ts`, computing `affected.editedCount`
  (`Transaction.version > 1`), `affected.verifiedCount` (`Transaction.verified`), and
  `affected.linkedGoalEntryCount` (data-model.md Undo Algorithm step 1) (depends on T003)
- [X] T028 [US3] Implement `undoImportBatch(foyerId, importBatchId)` in
  `backend/src/modules/imports/imports.service.ts`: in one `prisma.$transaction`, delete
  every `Transaction` and `RecurringRule` with that `importBatchId`, bump the `version` of
  every `SavingsGoal` that had a linked entry among the deleted transactions, and set
  `ImportBatch.undoneAt` (data-model.md Undo Algorithm step 2) (depends on T003)
- [X] T029 [US3] Implement `GET /api/foyers/{foyerId}/imports` and
  `GET /api/foyers/{foyerId}/imports/{importBatchId}` (both `requireFoyerMember`) and
  `DELETE /api/foyers/{foyerId}/imports/{importBatchId}` (`requireFoyerAdmin`) in
  `backend/src/modules/imports/imports.routes.ts` (depends on T027, T028)
- [X] T030 [P] [US3] Implement `ImportBatchRow` — fileName, counts, undone state, an undo
  action visible only to admins — in `frontend/src/components/ImportBatchRow.tsx`
- [X] T031 [P] [US3] Implement `importsApi.list()`, `importsApi.get()`, and
  `importsApi.undo()` in `frontend/src/services/importsApi.ts` (depends on T012)
- [X] T032 [US3] Wire the past-imports list and an undo confirmation dialog (showing
  `affected` before the admin confirms) into `ImportData.tsx` (depends on T030, T031)

**Checkpoint**: User Stories 1, 2, and 3 all work independently.

---

## Phase 6: User Story 4 - Recognize recurring spending and set it up automatically (Priority: P2)

**Goal**: A repeating pattern in the imported file is offered as one Recurring Rule instead
of many individual transactions, declinable before confirming.

**Independent Test**: Import a file with the same type/category/amount recurring monthly
for three months; confirm the preview offers one recurring group and confirming it creates
a real Recurring Rule whose future occurrences the existing generation engine picks up;
declining it instead imports the rows as plain transactions.

### Tests for User Story 4

- [X] T033 [P] [US4] Integration test: a file with the same `(type, category,
  amountCents)` repeating at a consistent weekly/monthly/yearly interval at least 3 times
  is offered as one recurring group in the preview, and confirming it creates a real
  `RecurringRule` (spec US4 AC1, FR-011) in
  `backend/tests/integration/import-recurring-detection.test.ts`
- [X] T034 [P] [US4] Integration test: declining a suggested group via
  `declinedRecurringGroupKeys` on confirm imports its rows as plain individual
  transactions instead (spec US4 AC2) in
  `backend/tests/integration/import-recurring-decline.test.ts`

### Implementation for User Story 4

- [X] T035 [US4] Implement `recurring-detection.ts`: group remaining rows by `(type,
  category, amountCents)`, sort by date, and test consecutive dates against the existing
  `stepOccurrence` (`recurring-rules/occurrence-dates.ts`) for each frequency, qualifying a
  group once 3+ consecutive rows match one frequency exactly (research.md #4) in
  `backend/src/modules/imports/recurring-detection.ts`
- [X] T036 [US4] Wire recurring-group detection into `previewImport`'s `recurringGroups`
  response (depends on T018, T035)
- [X] T037 [US4] Wire accepted-group persistence into `confirmImport`: for each group not
  in `declinedRecurringGroupKeys`, create one `RecurringRule`
  (`RecurringRule.importBatchId` set, `RecurringRule.lastGeneratedUntil` = the group's last
  imported date) and insert its rows as `Transaction`s with `recurringRuleId` set — the
  same shape `generateDueTransactions` would have produced (data-model.md Preview/Confirm
  Algorithm step 7, research.md #5) in `backend/src/modules/imports/imports.service.ts`
  (depends on T010, T035)
- [X] T038 [P] [US4] Implement the recurring-group accept/decline control in
  `ImportPreviewSummary.tsx` (depends on T021)
- [X] T039 [US4] Wire declined group keys from `ImportPreviewSummary` into the confirm call
  in `ImportData.tsx` (depends on T023, T038)

**Checkpoint**: User Stories 1 through 4 all work independently.

---

## Phase 7: User Story 5 - Bring savings goal history along with the transactions (Priority: P3)

**Goal**: A row naming a savings goal becomes a goal entry against that goal, creating it
automatically if it doesn't exist yet.

**Independent Test**: Import a file where some rows name a savings goal; confirm those rows
become goal entries against that goal (created automatically if new) rather than plain
transactions.

### Tests for User Story 5

- [X] T040 [P] [US5] Integration test: a row naming an existing savings goal becomes a goal
  entry linked to it, exactly as a manual contribution would (spec US5 AC1, FR-012) in
  `backend/tests/integration/import-goal-mapping-existing.test.ts`
- [X] T041 [P] [US5] Integration test: a row naming a goal that doesn't exist yet creates an
  open-ended goal and its first entry (spec US5 AC2, FR-012) in
  `backend/tests/integration/import-goal-mapping-new.test.ts`

### Implementation for User Story 5

- [X] T042 [US5] Implement goal-name resolution in
  `backend/src/modules/imports/imports.service.ts`: for each remaining row carrying a goal
  name, match an existing `SavingsGoal` by case-insensitive name within the foyer or mark it
  to be created (research.md #7); wire into `previewImport`'s `goalMappings` response
  (depends on T018)
- [X] T043 [US5] Wire goal-entry persistence into `confirmImport`: resolve or `create` the
  `SavingsGoal` (open-ended — `targetAmountCents`/`targetDate` left `null`, per Assumptions)
  once per distinct new name, then `create` a `GoalEntry` with `sourceTransactionId` set to
  each named row's new transaction (data-model.md Preview/Confirm Algorithm step 7) in
  `backend/src/modules/imports/imports.service.ts` (depends on T037, T042)
- [X] T044 [P] [US5] Display the goal-mapping summary (which rows fund which goal, new vs.
  existing) in `ImportPreviewSummary.tsx` (depends on T021)

**Checkpoint**: All five user stories work independently.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T045 [P] Check WCAG 2.2 AA contrast and keyboard navigation on `ImportData`,
  `ImportPreviewSummary`, and `ImportBatchRow` per Constitution IV
- [X] T046 [P] Add unit tests for `csv-parser.ts`, `duplicate-detection.ts`, and
  `recurring-detection.ts` edge cases (quoted CSV fields, month-end clamping, exact-match
  boundaries) in `backend/tests/unit/`
- [X] T047 Run every quickstart.md validation scenario end-to-end against a local dev
  environment
- [X] T048 [P] Update `README.md` with the new `csv-parse` dependency, if the project's
  README documents dependencies (no new environment variable is introduced)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–7)**: All depend on Foundational completion; otherwise
  independent of each other in principle, though US2–US5 all extend the same
  `imports.service.ts`/`imports.routes.ts` files that US1 creates, so in practice US1
  should land first and the others proceed sequentially (or with care to avoid touching the
  same lines concurrently)
- **Polish (Phase 8)**: Depends on all five user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Parsing/detection modules before service functions before routes before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Foundational tasks T003–T004 are sequential within T003 (schema before migration) but
  T004 can proceed in parallel with T003 once T001 is done
- Within a story, [P] tasks touch different files and can be done in parallel (e.g., all
  test tasks per story, or a frontend component/service pair)
- Across stories, each story's test tasks can be drafted in parallel ahead of their own
  implementation tasks, since test files are story-specific

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for POST /api/foyers/{foyerId}/imports/confirm in backend/tests/contract/imports.confirm.test.ts"
Task: "Integration test for confirming a CSV into an empty foyer in backend/tests/integration/import-confirm-basic.test.ts"
Task: "Integration test for a non-overlapping additive import in backend/tests/integration/import-confirm-additive.test.ts"
Task: "Integration test for admin-only enforcement in backend/tests/integration/import-admin-only.test.ts"

# Frontend scaffolding together (after the backend endpoint exists):
Task: "Implement importsApi.confirm() in frontend/src/services/importsApi.ts"
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1 — the bare import works end-to-end
4. Phase 4: User Story 2 — the preview/safety layer that makes it trustworthy to ship
5. **STOP and VALIDATE**: an admin can preview, review, and confirm a CSV import
   correctly, with no data loss on cancel
6. Demo if ready — note that without US3, a bad import can't yet be undone except by
   manual cleanup

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. + US1 → bare confirm works (not yet reviewable before saving)
3. + US2 → preview-first flow, duplicate-safe (true MVP)
4. + US3 → a mistaken import can be undone, by any admin
5. + US4 → recurring spending no longer floods the transaction list
6. + US5 → savings-goal history comes along too
7. + Polish → accessibility check, unit tests, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every constrained field in data-model.md (`ImportBatch.foyerId`,
  `ImportBatch.createdByUserId`, `ImportBatch.fileName`, `ImportBatch.totalRows`,
  `ImportBatch.importedCount`, `ImportBatch.duplicateCount`, `ImportBatch.problemCount`,
  `ImportBatch.undoneAt`, `ImportBatch.createdAt`, `Transaction.importBatchId`,
  `RecurringRule.importBatchId`) is cited in at least one task above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
