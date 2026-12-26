# Implementation Plan: Solde de départ

**Branch**: `023-opening-balance` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One column, `Foyer.openingBalanceCents` (0 by default, may be negative), added once in
`balanceCents()`, from which every balance of the application derives: dashboard, projections,
alerts and the monthly email. `PUT /api/foyers/:foyerId/balance` receives today's real balance and
sets the column.

## Design Decisions

- **An attribute of the foyer, not a transaction**: recorded as an income, the opening balance would
  distort the month's income, the comparison with the previous month and the analyses.
- **The member gives today's balance, not the opening one**: it is the only figure their bank shows.
  The server subtracts what was recorded up to today.
- **Set, never incremented**: `opening = real balance - movements` does not depend on the previous
  opening balance, so the same correction sent twice or by two members applies once.
- **Bounds**: the column is a 32-bit integer like every amount; the result is checked, not only the
  figure received.
- **Getting started**: shown while the foyer has no recurring rule and fewer than four transactions,
  so it leaves by itself, without a setting to dismiss it.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | One formula, tested with known inputs: empty foyer, foyer with history, overdraft, double correction, out of range. Auditable: the dialog shows the opening balance, the activity log who changed it. |
| II. Real vs. Projected | Counts movements recorded up to today only; projections start from it. |
| III. Household & Member Integrity | Members of the foyer only. |
| IV. Accessibility | Labelled field with its hint, icon button with a name; axe run in the four themes. |
| V. Simplicity | One field, opened from the balance it corrects. |

**Result**: PASS.

## Tests

`backend/tests/integration/opening-balance.test.ts`.
