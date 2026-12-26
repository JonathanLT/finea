# Implementation Plan: Budgets par catégorie

**Branch**: `019-category-budgets` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One table, `category_budgets` (primary key: foyer + category), one module, `modules/budgets`, one
page, and a card on the dashboard. `alerts.service.ts` compares the current month with it.

## Design Decisions

- **One amount, no month**: a budget is a habit, not a monthly chore. Changing it therefore also
  changes what past months are compared with; a history would need a start month per row.
- **Same figures everywhere**: `expensesByCategory` in the dashboard service feeds the budgets, the
  analyses page and the monthly email.
- **Everyone can edit**: like transactions and recurring rules. The activity log says who did.
- **Integer comparison for 90 %**: `spent * 10 < budget * 9`, so that no rounding can move the
  threshold.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Sums are made by PostgreSQL on integer cents; both thresholds are tested to the cent. |
| II. Real vs. Projected | Only recorded transactions are counted, never a projection. |
| III. Household & Member Integrity | Scoped to the foyer; members only. |
| IV. Accessibility | The gauge always comes with a text and an icon ("Presque atteint : il reste…"). |
| V. Simplicity | Six categories, one field each. Answers "Où en est mon budget ?". |

**Result**: PASS.

## Tests

`backend/tests/integration/budgets.test.ts`, `backend/tests/integration/alerts.test.ts`.
