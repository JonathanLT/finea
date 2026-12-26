# Data Model: Savings Goals

Two new Prisma models (new migration), plus one small addition to the existing Dashboard
computation (research.md #4). No existing model's columns change.

## Entities

### SavingsGoal (persisted)

| Field | Type | Notes |
|---|---|---|
| `id` | `string` (uuid) | Primary key. |
| `foyerId` | `string` (uuid) | FK → `Foyer`, `onDelete: Cascade`. Scopes the goal (FR-013). |
| `createdByUserId` | `string` (uuid) | FK → `User`. Attribution, mirrors `RecurringRule.createdByUserId`. |
| `name` | `string` | Required, non-empty (FR-001). |
| `targetAmountCents` | `int` | Required, **must be > 0** (FR-001, FR-007). |
| `targetDate` | `date?` | Optional (FR-002). |
| `version` | `int`, default `1` | Optimistic concurrency; incremented on every edit **and** every entry recorded against this goal (research.md #5, FR-014). |
| `createdAt` / `updatedAt` | `datetime` | Standard audit columns, same as every existing model. |

No `active` column: a goal is removed by deleting it (FR-012), not by deactivating it — there
is no "paused goal" concept in the spec.

### GoalEntry (persisted)

| Field | Type | Notes |
|---|---|---|
| `id` | `string` (uuid) | Primary key. |
| `goalId` | `string` (uuid) | FK → `SavingsGoal`, `onDelete: Cascade` (FR-012: deleting a goal removes its history). |
| `foyerId` | `string` (uuid) | Denormalized from the goal (research.md #3), for a single-table balance-sum query. |
| `type` | `GoalEntryType` (`contribution` \| `withdrawal`) | Direction of the movement. |
| `amountCents` | `int` | Always stored positive; **must be > 0** (FR-007). Sign is derived from `type` wherever summed. |
| `date` | `date` | When the money moved; user-settable, like `Transaction.date`. |
| `note` | `string?` | Optional, mirrors `Transaction.note`. |
| `recordedByUserId` | `string` (uuid) | FK → `User`. Attribution. |
| `createdAt` | `datetime` | Audit column. No `updatedAt`/`version`: an entry is immutable (research.md #6) — it is never edited in place. |

### GoalSummary (derived, never persisted — returned by the API)

| Field | Type | Computation |
|---|---|---|
| `savedAmountCents` | `int` | Sum of this goal's `GoalEntry.amountCents`, contributions `+`, withdrawals `-` (research.md #2). |
| `progressPercent` | `int` (0–100+, uncapped above 100) | `round(savedAmountCents / targetAmountCents * 100)`. |
| `achieved` | `boolean` | `savedAmountCents >= targetAmountCents` (FR-009). |
| `overdue` | `boolean` | `targetDate` is set, is before today, and `achieved` is `false` (FR-010). |

## Computation Algorithm — per goal, on every list/read

1. Sum the goal's own `GoalEntry` rows (contributions `+`, withdrawals `-`) → `savedAmountCents`.
2. `progressPercent = round(savedAmountCents / targetAmountCents * 100)`.
3. `achieved = savedAmountCents >= targetAmountCents`.
4. `overdue = targetDate != null && targetDate < today && !achieved`.

## Dashboard integration (extends `computeMonthlyOverview`, no new endpoint)

A new helper sums net goal holdings as of a given date, the same shape as the existing
`sumSigned` helper for `Transaction`:

```
netGoalHoldingsCents(foyerId, asOf) =
  Σ GoalEntry.amountCents where foyerId, date <= asOf, type = contribution
  − Σ GoalEntry.amountCents where foyerId, date <= asOf, type = withdrawal
```

Applied in `dashboard.service.ts` (research.md #4):

- `currentBalanceCents -= netGoalHoldingsCents(foyerId, today)`
- A **past** month's `endOfMonthBalanceCents -= netGoalHoldingsCents(foyerId, monthEnd)`
- A **current/future** month's projected `endOfMonthBalanceCents` needs no separate change —
  it already derives from `currentBalanceCents`.

`recordedIncomeCents` / `recordedExpenseCents` are untouched: they only ever sum `Transaction`
rows, and `GoalEntry` is never written there (FR-016).

## Validation Rules

- `SavingsGoal.name`: required, non-empty.
- `SavingsGoal.targetAmountCents`: integer > 0 (FR-001, FR-007).
- `SavingsGoal.targetDate`: optional; no constraint on it being in the past at creation time
  (spec edge case: an already-overdue goal is allowed, just shown as overdue).
- `GoalEntry.amountCents`: integer > 0 (FR-007).
- A `withdrawal` entry MUST NOT be recorded if `amountCents` is greater than the goal's
  current `savedAmountCents` at the time of the request (FR-006).
- Every write that targets an existing `SavingsGoal` (edit, contribution, withdrawal, delete)
  MUST include the goal's last-known `version` and is rejected with 409 if it no longer
  matches (FR-014, research.md #5).
