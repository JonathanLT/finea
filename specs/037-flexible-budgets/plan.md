# Implementation Plan: Budgets plus souples

**Branch**: `037-flexible-budgets` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`category_budgets` gets one row per change instead of one per category: `startMonth` joins its key, a null
amount means removed, `carryOver` is the choice of FR-002. Two pure functions answer the rest: which row is
in force in a month, and how much the months before leave.

## Design Decisions

- **Rows that exist start in 1970** (FR-006): they stay in force for every month, as today.
- **A change is always for the current month** (upsert): correcting it the same day replaces it, and
  nothing can rewrite a past month (SC-001).
- **The amount carried is computed, never stored**, from the first month with a carry-over: a late
  transaction or a deleted one is always counted.
- **Never below zero** (FR-003): the balance already shows an overspend; a budget that starts lower would
  only blame (docs/DESIGN.md).
- **Not carried into months to come** (principle II): the current month could still spend it.
- **The API gives `budgetCents` and `carriedCents` apart**; the meter and the alerts add them up.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Integer cents, pure functions, unit-tested month by month. |
| II. Real vs. Projected | Only months that are over leave something. |
| III. Household & Member Integrity | Same routes and log; the log says when the rest is carried. |
| IV. Accessibility | A labelled checkbox; amounts in words. |
| V. Simplicity | No new screen, no new table; off by default. |

**Result**: PASS.

## Tests

`backend/tests/unit/budget-history.test.ts`, `backend/tests/integration/budgets.test.ts`,
`frontend/tests/unit/BudgetsPage.test.tsx`, `BudgetMeter.test.tsx`.
