# Quickstart: Dashboard & Balance Projection

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shape is in [contracts/api.yaml](./contracts/api.yaml); the
computation algorithm is in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with Transaction Tracking and Recurring Transactions
  already in place.
- A foyer with: some recorded transactions in the current month, and at least one active
  recurring rule with a still-upcoming occurrence this month.

## Setup

No migration, no new environment variable, no new dependency — this feature adds only a new
backend module and frontend page over existing tables.

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Scenarios below assume "today" is `2026-12-23`; substitute the actual current date when
running them.

### 1. This month's financial overview (User Story 1)

1. Record a +2000€ income and a -500€ expense dated this month, as any member.
2. `GET /api/foyers/:id/dashboard` (no `month` param). **Expect**: `200`;
   `currentBalanceCents` equals the sum of every recorded transaction dated on or before
   today; `recordedIncomeCents`/`recordedExpenseCents` reflect the two transactions above;
   `endOfMonthBalanceIsProjected: true`.
3. With an active recurring rule whose next occurrence is later this month, repeat step 2.
   **Expect**: `endOfMonthBalanceCents = currentBalanceCents + that occurrence's signed
   amount`.
4. On a brand-new foyer with no transactions, repeat step 2. **Expect**: `200`; every figure
   is `0`, `upcomingOccurrences: []` — no error.
5. Before visiting Transactions or Recurring Rules at all, create (via seed data or a direct
   DB insert for test setup) a recurring rule whose occurrence is already due today, then call
   `GET /api/foyers/:id/dashboard` as the very first request. **Expect**: `200`; that
   occurrence is generated as a real transaction (verify via
   `GET /api/foyers/:id/transactions`) and is reflected in `currentBalanceCents` (FR-013).

### 2. Upcoming charges for the rest of the month (User Story 2)

1. `GET /api/foyers/:id/dashboard`. **Expect**: the active rule's later-this-month occurrence
   appears in `upcomingOccurrences` with its `date`, `amountCents`, and `category`.
2. Deactivate that rule (`PATCH /api/foyers/:id/recurring-rules/:ruleId/active`), then repeat
   step 1. **Expect**: it no longer contributes to `upcomingOccurrences` or
   `endOfMonthBalanceCents`.
3. Reactivate it, then repeat step 1 after its due date has passed (or use a date in the past
   relative to a simulated "today"). **Expect**: the occurrence is now a real transaction
   (counted in `recordedIncomeCents`/`recordedExpenseCents`), no longer in
   `upcomingOccurrences`.

### 3. Browse a different month (User Story 3)

1. `GET /api/foyers/:id/dashboard?month=2026-11` (a fully elapsed past month). **Expect**:
   `isPastMonth: true`, `endOfMonthBalanceIsProjected: false`, `upcomingOccurrences: []`, and
   `endOfMonthBalanceCents` equal to the sum of every transaction dated on or before
   2026-11-30.
2. `GET /api/foyers/:id/dashboard?month=2027-03` (a future month). **Expect**:
   `isPastMonth: false`, `endOfMonthBalanceIsProjected: true`, and `upcomingOccurrences`
   listing every occurrence due in March 2027 only (not February's or January's, which are
   already folded into the running balance by then).
3. `GET /api/foyers/:id/dashboard` (no `month`). **Expect**: identical to Scenario 1's result
   — navigating away and back changes nothing persisted.
4. As an account that is not a member of the foyer, repeat step 3. **Expect**: `403`.

## Out of scope for this quickstart

docs/DESIGN.md's richer visualizations (balance-evolution curve, category ring chart, income/expense
bar chart) and secondary elements (budget alerts, member-activity feed) are deferred to a later
analytics feature and are not exercised here.
