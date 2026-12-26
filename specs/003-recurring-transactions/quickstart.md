# Quickstart: Recurring Transactions

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml);
entities, the generation algorithm, and conflict handling are in
[data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with Transaction Tracking already in place (see
  `specs/002-transaction-tracking/quickstart.md`).
- An existing foyer with at least two member accounts — any two work, since this feature
  grants equal rights to every member.

## Setup

```bash
cd backend && npx prisma migrate dev   # applies the RecurringRule model/enum and the new
                                        # Transaction.recurringRuleId column
```

No new environment variables or dependencies are introduced by this feature.

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Each scenario maps to an acceptance scenario in spec.md. Run them via the UI, or via `curl`
against the API directly using the endpoints in contracts/api.yaml. Scenarios below assume
"today" is `2026-12-23`; substitute the actual current date when running them.

### 1. Define a recurring rule and catch-up generation (User Story 1)

1. As any member of the foyer, define a monthly expense with a start date three months in
   the past: `POST /api/foyers/:id/recurring-rules` with `{ type: "expense", category:
   "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-23" }`.
2. **Expect**: `201`; the response's `createdByUserId` is the caller, `active` is `true`,
   `version` is `1`.
3. `GET /api/foyers/:id/transactions?category=logement`. **Expect**: exactly 4 transactions
   (Sep 23, Oct 23, Nov 23, Dec 23), each `amountCents: 85000`, `recurringRuleId` set to the
   new rule's id, `recordedByUserId` equal to the rule's `createdByUserId`.
4. Attempt to define a rule with `amountCents: 0`. **Expect**: `400`.
5. Define a rule with `frequency: "monthly"`, `startDate: "2026-01-31"`. **Expect**: `201`;
   among its generated transactions, the February occurrence is dated `2026-02-28`
   (end-of-month clamping, FR-012).

### 2. View the foyer's recurring rules (User Story 2)

1. `GET /api/foyers/:id/recurring-rules` as any member. **Expect**: both rules from
   Scenario 1, each showing type, category, amount, frequency, start date, and a
   `nextOccurrenceDate` one period after its last generated occurrence.
2. Deactivate one rule (see Scenario 4, step 1), then repeat step 1. **Expect**: the
   deactivated rule has `active: false` and `nextOccurrenceDate: null`, clearly distinct
   from the active one.
3. As an account that is not a member of the foyer, repeat step 1. **Expect**: `403`.

### 3. Edit a rule without touching its generated transactions (User Story 3)

1. Edit the Scenario 1 rule's amount: `PATCH /api/foyers/:id/recurring-rules/:ruleId` with
   the current `version` and `{ amountCents: 90000 }`. **Expect**: `200`; `version` is now
   `2`.
2. `GET /api/foyers/:id/transactions?category=logement`. **Expect**: the 4 transactions
   from Scenario 1 are unchanged (`amountCents: 85000` each) — the edit affects only future
   generation, not what already exists.
3. Retry the same edit with the original (now-stale) `version: 1`. **Expect**: `409`.

### 4. Deactivate, reactivate, and delete (User Story 4)

1. Deactivate the Scenario 1 rule: `PATCH
   /api/foyers/:id/recurring-rules/:ruleId/active` with `{ active: false, version: 2 }`.
   **Expect**: `200`; `active` is `false`, `version` is now `3`.
2. `GET /api/foyers/:id/transactions?category=logement` again (after today has advanced, or
   simulated). **Expect**: no new transaction appears for this rule while deactivated.
3. Reactivate it: `PATCH /api/foyers/:id/recurring-rules/:ruleId/active` with `{ active:
   true, version: 3 }`. **Expect**: `200`; generation resumes going forward only (no
   retroactive catch-up for the deactivated period).
4. Delete the Scenario 1 rule, passing its current version: `DELETE
   /api/foyers/:id/recurring-rules/:ruleId?version=4`. **Expect**: `204`; it no longer
   appears in `GET /api/foyers/:id/recurring-rules`, while its 4 generated transactions
   still appear in `GET /api/foyers/:id/transactions` (now with `recurringRuleId: null`).
5. As an account that is not a member of the foyer, attempt to edit, deactivate, or delete
   the remaining rule. **Expect**: `403` for each.

## Out of scope for this quickstart

Showing upcoming (not-yet-due) occurrences as a projection/timeline, and computing a
projected household balance, are separate, later features and are not exercised here.
