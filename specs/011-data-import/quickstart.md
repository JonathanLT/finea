# Quickstart: Import Existing Financial Data

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml);
entities and algorithms are in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with the Transaction Tracking, Recurring
  Transactions, and Savings Goals features already in place.
- An existing foyer with at least two member accounts: one admin and one regular (non-
  admin) member — the distinction matters for every scenario below.

## Setup

```bash
cd backend && npx prisma migrate dev   # applies ImportBatch + importBatchId columns
npm install csv-parse --workspace=backend   # or: cd backend && npm install csv-parse
```

No new environment variables are introduced by this feature.

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Each scenario maps to a user story in spec.md. Run them via the UI, or via `curl` against
the API directly using the endpoints in contracts/api.yaml. Sample CSV rows use headers
`date,amountCents,type,category,note`.

### 1. Bring past transactions into Finéa (User Story 1)

1. As the foyer's admin, build a small CSV:
   ```csv
   date,amountCents,type,category,note
   2026-11-01,250000,income,salaire,Paie de novembre
   2026-11-05,4500,expense,alimentation,Courses
   ```
2. `POST /api/foyers/:id/imports/preview` with `{ fileName: "test.csv", csv: "<above>" }`.
   **Expect**: `200`; `importCount: 2`, `duplicates: []`, `problems: []`.
3. `POST /api/foyers/:id/imports/confirm` with the same body. **Expect**: `201`; an
   `ImportBatch` with `importedCount: 2`.
4. `GET /api/foyers/:id/transactions`. **Expect**: both rows appear as ordinary
   transactions, `recordedByUserId` set to the admin, and the dashboard balance reflects
   them exactly as if entered by hand (SC-004).

### 2. Catch problems before anything is saved (User Story 2)

1. Preview a file mixing a valid row with a bad amount (`amountCents: "oops"`) and a row
   that duplicates Scenario 1's expense exactly (`2026-11-05,4500,expense,alimentation,
   Courses`). **Expect**: `200`; `problems` lists the bad row by its position;
   `duplicates` lists the repeated row by its position; `importCount` excludes both.
2. Do **not** call `confirm`. `GET /api/foyers/:id/transactions`. **Expect**: unchanged
   from Scenario 1 — nothing from this preview was saved (FR-003).

### 3. Undo an import that turned out to be wrong (User Story 3)

1. `GET /api/foyers/:id/imports`. **Expect**: `200`; the Scenario 1 batch appears, visible
   even to the non-admin member (FR-016).
2. `GET /api/foyers/:id/imports/:importBatchId`. **Expect**: `affected.editedCount: 0`,
   `verifiedCount: 0`, `linkedGoalEntryCount: 0` (nothing has touched these rows yet).
3. Edit one of the imported transactions by hand, then verify the other
   (`PATCH .../transactions/:id/verified`). Repeat step 2. **Expect**: `affected.
   editedCount: 1`, `verifiedCount: 1`.
4. `DELETE /api/foyers/:id/imports/:importBatchId` as an admin (any admin, not only the one
   who ran it). **Expect**: `204`; both transactions are gone from
   `GET /api/foyers/:id/transactions`; the batch still appears in
   `GET /api/foyers/:id/imports` with `undoneAt` set.
5. As the non-admin member, repeat step 4 on a different batch. **Expect**: `403`.

### 4. Recognize recurring spending and set it up automatically (User Story 4)

1. Preview/confirm a CSV with the same `type`/`category`/`amountCents` on the 1st of three
   consecutive months (e.g. rent). **Expect**: the preview's `recurringGroups` lists one
   group spanning all three rows; after confirm, `GET /api/foyers/:id/recurring-rules`
   shows a new rule with `lastGeneratedUntil` equal to the third month's date.
2. Repeat, but pass that group's `key` in `declinedRecurringGroupKeys` on `confirm`.
   **Expect**: no new recurring rule; all three rows still appear as plain transactions.

### 5. Bring savings goal history along with the transactions (User Story 5)

1. Preview/confirm a CSV row with an extra `goalName` column naming a goal that doesn't
   exist yet (e.g. `Vacances`). **Expect**: `goalMappings` shows `existingGoalId: null`;
   after confirm, `GET /api/foyers/:id/savings-goals` shows a new open-ended "Vacances"
   goal, and its entries include this row's contribution.
2. Repeat with a `goalName` matching an existing goal. **Expect**: `goalMappings` shows
   that goal's id; after confirm, no new goal is created — the entry is added to the
   existing one.

## Out of scope for this quickstart

Bank-specific formats (OFX/QIF), multi-currency amounts, and re-importing an undone batch
are out of scope for this feature (spec.md Assumptions).
