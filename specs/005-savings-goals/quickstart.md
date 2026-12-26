# Quickstart: Savings Goals

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml); the
computation and Dashboard integration are in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with Transaction Tracking, Recurring Transactions, and
  Dashboard & Balance Projection already in place.
- A foyer with at least one recorded transaction (so the current balance is non-zero before
  creating a goal).

## Setup

This feature adds a new migration (`SavingsGoal`, `GoalEntry`). Run the Prisma migration
before starting the backend:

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

### 1. Create a goal and contribute toward it (User Story 1)

1. `POST /api/foyers/:id/savings-goals` with `{ name: "Vacances", targetAmountCents: 100000 }`.
   **Expect**: `201`; `savedAmountCents: 0`, `progressPercent: 0`, `achieved: false`.
2. Note the foyer's current balance from `GET /api/foyers/:id/dashboard`
   (`currentBalanceCents`).
3. `POST /api/foyers/:id/savings-goals/:goalId/entries` with
   `{ type: "contribution", amountCents: 30000, date: "2026-12-23", version: 1 }`.
   **Expect**: `201`; `savedAmountCents: 30000`, `progressPercent: 30`.
4. `GET /api/foyers/:id/dashboard` again. **Expect**: `currentBalanceCents` is exactly 30000
   less than the value noted in step 2 (FR-004); `recordedIncomeCents`/`recordedExpenseCents`
   are unchanged (FR-016 — the contribution never touches those).
5. Record a further contribution of 70000. **Expect**: `savedAmountCents: 100000`,
   `achieved: true`.

### 2. See all goals alongside the balance (User Story 2)

1. Create a second goal and contribute to it by a different amount.
2. `GET /api/foyers/:id/savings-goals`. **Expect**: both goals listed, each with its own
   `savedAmountCents`/`progressPercent`/`achieved`, independent of the other.
3. `GET /api/foyers/:id/dashboard`. **Expect**: `currentBalanceCents` is reduced by the
   **combined** total held across both goals.

### 3. Correct or wind down a goal (User Story 3)

1. `PATCH /api/foyers/:id/savings-goals/:goalId` with
   `{ targetAmountCents: 50000, version: <current> }`. **Expect**: `200`; `progressPercent`
   recalculates against the new target; `version` incremented.
2. `POST .../entries` with `{ type: "withdrawal", amountCents: 1000000, ... }` (larger than
   the goal's saved amount). **Expect**: `400` (FR-006); nothing changes.
3. `POST .../entries` with a valid, smaller withdrawal. **Expect**: `201`; `savedAmountCents`
   decreases; `GET /api/foyers/:id/dashboard`'s `currentBalanceCents` increases by the same
   amount (FR-005).
4. Retry step 1's `PATCH` with the **same, now-stale** `version`. **Expect**: `409` (FR-014).
5. `DELETE /api/foyers/:id/savings-goals/:goalId` with the current `version`. **Expect**:
   `204`; the goal no longer appears in `GET /api/foyers/:id/savings-goals`, and its entries
   are gone too.

### 4. Edge cases

1. `POST /api/foyers/:id/savings-goals` with `targetAmountCents: 0`. **Expect**: `400`
   (FR-007).
2. Create a goal with `targetDate` already in the past, with `savedAmountCents` below target.
   **Expect**: `overdue: true` once that date has passed.
3. `GET /api/foyers/:id/savings-goals` on a brand-new foyer. **Expect**: `200`, `[]` — no
   error.
4. As an account that is not a member of the foyer, repeat any request above. **Expect**:
   `403`.

## Out of scope for this quickstart

Automatic/recurring allocation toward a goal, notifications for achieved/overdue goals, and
per-member (rather than foyer-wide) goals are out of scope for this feature (see spec.md's
Assumptions) and are not exercised here.
