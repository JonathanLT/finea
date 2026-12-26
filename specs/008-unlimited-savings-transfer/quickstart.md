# Quickstart: Épargne illimitée et virements automatiques dépense → épargne

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml) (this
feature's own additions) plus the existing 002/005 contracts; the link/unlink/sync routine and
the Dashboard fix are in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with Transaction Tracking, Recurring Transactions,
  Dashboard & Balance Projection, and Savings Goals already in place.
- A foyer with at least one member.

## Setup

This feature adds one migration (`Foyer.defaultSavingsGoalId`, `GoalEntry.sourceTransactionId`,
`GoalEntry.updatedAt`). Run it before starting the backend:

```bash
cd backend && npx prisma migrate dev
```

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Scenarios below assume "today" is `2026-12-23`; substitute the actual current date when
running them.

### 1. A manual "Épargne" expense links automatically (User Story 1, FR-003)

1. `POST /api/foyers/:id/savings-goals` with `{ name: "Vacances", targetAmountCents: 100000 }`.
   **Expect**: `201`; `isDefault: false`.
2. `PATCH /api/foyers/:id/savings-goals/:goalId/default` with `{ isDefault: true, version: 1 }`.
   **Expect**: `200`; `isDefault: true`.
3. `POST /api/foyers/:id/transactions` with `{ type: "expense", category: "epargne",
   amountCents: 10000, date: "2026-12-23" }`. **Expect**: `201`; `linkedGoalEntryId` is set.
4. `GET /api/foyers/:id/savings-goals`. **Expect**: the goal's `savedAmountCents: 10000`, with
   no second manual entry ever submitted (FR-003).
5. `GET /api/foyers/:id/savings-goals/:goalId/entries`. **Expect**: one entry,
   `origin: "automatic"`, `amountCents: 10000`.
6. `GET /api/foyers/:id/dashboard`. **Expect**: `currentBalanceCents` is reduced by 10000
   exactly once — not twice (research.md #7). Compare against the balance before step 3.

### 2. Editing or deleting the source expense keeps the goal in sync (FR-008, FR-010)

1. `PATCH /api/foyers/:id/transactions/:transactionId` to change `amountCents` from the
   scenario above to `15000` (with the transaction's current `version`). **Expect**: `200`;
   `GET .../entries` now shows that entry's `amountCents: 15000` and an updated `updatedAt`.
2. Change the transaction's `category` away from `"epargne"`. **Expect**: `200`;
   `GET .../entries` no longer lists that entry; the goal's `savedAmountCents` drops by 15000.
3. Change it back to `"epargne"`. **Expect**: a **new** automatic entry appears, linked to the
   same transaction, `savedAmountCents` increases again by the transaction's current amount.
4. `DELETE /api/foyers/:id/transactions/:transactionId`. **Expect**: `204`; the linked entry is
   gone; the goal's `savedAmountCents` drops accordingly.

### 3. A recurring "Épargne" rule links its generated transactions too (FR-003, research.md #6)

1. `POST /api/foyers/:id/recurring-rules` with `{ type: "expense", category: "epargne",
   amountCents: 20000, frequency: "monthly", startDate: "2026-11-23" }`.
2. `GET /api/foyers/:id/transactions` (triggers catch-up generation). **Expect**: the generated
   "Épargne" transaction(s) each have a non-null `linkedGoalEntryId`, with no manual step.
3. `GET /api/foyers/:id/savings-goals/:goalId/entries`. **Expect**: one `origin: "automatic"`
   entry per generated transaction.

### 4. No default goal yet (FR-006)

1. On a brand-new foyer with no savings goal at all, `POST /api/foyers/:id/transactions` with
   `category: "epargne"`. **Expect**: `201`; `linkedGoalEntryId: null` — the expense is still
   recorded normally.
2. Create a goal and `PATCH .../default` with `{ isDefault: true, version: 1 }`. **Expect**:
   `200`; `GET .../entries` now shows one `origin: "automatic"` entry for the step-1 expense —
   the backfill (FR-007) picked it up, with no duplicate created on a repeated `PATCH` with the
   same `isDefault: true` and a fresh `version`.

### 5. Deleting the default goal is blocked (FR-013)

1. `DELETE /api/foyers/:id/savings-goals/:goalId` for the current default goal, with its
   current `version`. **Expect**: `400` — the member must clear or move the default
   designation first.
2. `PATCH .../default` with `{ isDefault: false, version: <current> }`, then retry the same
   `DELETE`. **Expect**: `204`.

### 6. Épargner sans plafond (User Story 2, FR-001, FR-002 — already-working behavior)

1. `POST /api/foyers/:id/savings-goals` with `targetAmountCents: 2100000000` (well above a
   realistic household's savings, still inside the shared numeric ceiling — research.md #1).
   **Expect**: `201`, no plafond error.
2. Record contributions (manual or via linked "Épargne" expenses) until `savedAmountCents >=
   targetAmountCents`. **Expect**: `achieved: true`.
3. Record one more contribution. **Expect**: `201`; `savedAmountCents` keeps increasing past
   the target, with no blocking error.

## Out of scope for this quickstart

Automatic *withdrawals* from a goal (only contributions are ever auto-linked — data-model.md),
designating more than one default goal at once (the pointer is single-valued by construction),
and moving an already-linked entry from one goal to another when the default changes later
(FR-007 only ever links what wasn't linked yet) are out of scope and are not exercised here.
