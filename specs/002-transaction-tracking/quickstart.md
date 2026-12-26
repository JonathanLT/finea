# Quickstart: Transaction Tracking

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml);
entities and constraints are in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with the Foyer & Members feature already in place
  (see `specs/001-foyer-members/quickstart.md` for first-time setup).
- An existing foyer with at least two member accounts (one admin, one regular member) — any
  two accounts work, since this feature grants equal rights to every member.

## Setup

```bash
cd backend && npx prisma migrate dev   # applies the new Transaction model/enums
```

No new environment variables or dependencies are introduced by this feature.

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Each scenario maps to an acceptance scenario in spec.md. Run them via the UI, or via `curl`
against the API directly using the endpoints in contracts/api.yaml.

### 1. Record a transaction (User Story 1)

1. As any member of the foyer, record an expense: `POST /api/foyers/:id/transactions` with
   `{ type: "expense", category: "alimentation", amountCents: 4250, date: "2026-12-20" }`.
2. **Expect**: `201`; the response's `recordedByUserId` is the caller, `verified` is
   `false`, `version` is `1`.
3. Record an income the same way with `type: "income"`, `category: "salaire"`.
   **Expect**: `201`.
4. Attempt to record a transaction with `amountCents: 0`. **Expect**: `400`.
5. Attempt to record a transaction with `type: "income"` and `category: "transport"`
   (mismatched category). **Expect**: `400`.

### 2. View and filter the transaction history (User Story 2)

1. `GET /api/foyers/:id/transactions` as any member. **Expect**: every transaction recorded
   by any member of the foyer, both from Scenario 1.
2. `GET /api/foyers/:id/transactions?type=income`. **Expect**: only the income transaction.
3. `GET /api/foyers/:id/transactions?category=alimentation`. **Expect**: only the matching
   expense.
4. `GET /api/foyers/:id/transactions?dateFrom=2026-12-21`. **Expect**: neither transaction
   from Scenario 1 (both dated `2026-12-20` or earlier), confirming the date filter excludes
   non-matching rows.
5. As an account that is not a member of the foyer, repeat step 1. **Expect**: `403`.

### 3. Edit, delete, and conflict handling (User Story 3)

1. As a *different* member than the one who recorded the Scenario 1 expense, edit it:
   `PATCH /api/foyers/:id/transactions/:transactionId` with the current `version` and a
   corrected `amountCents`. **Expect**: `200`; the response's `version` is now `2`.
2. Retry the same edit request with the original (now-stale) `version: 1`.
   **Expect**: `409`.
3. Delete the Scenario 1 income transaction, passing its current `version` as a query
   parameter: `DELETE /api/foyers/:id/transactions/:transactionId?version=1`.
   **Expect**: `204`; it no longer appears in `GET /api/foyers/:id/transactions`.
4. As an account that is not a member of the foyer, attempt to edit or delete the remaining
   transaction. **Expect**: `403` for both.

### 4. Mark a transaction verified (User Story 4)

1. As any member, mark the edited transaction verified: `PATCH
   /api/foyers/:id/transactions/:transactionId/verified` with `{ verified: true, version: 2
   }`. **Expect**: `200`; `verified` is `true`, `version` is now `3`.
2. `GET /api/foyers/:id/transactions` and confirm the UI renders its verified status with a
   text label or icon (never color alone, per Constitution IV).
3. Remove the verified mark the same way with `{ verified: false, version: 3 }`.
   **Expect**: `200`; `verified` is `false` again.

## Out of scope for this quickstart

Recurring transactions, balance calculation, and balance projection are separate features
and are not exercised here.
