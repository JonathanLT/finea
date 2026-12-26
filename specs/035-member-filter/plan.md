# Implementation Plan: Filtre par membre

**Branch**: `035-member-filter` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`member` joins the query parameters of the transaction list, its count, and the expenses by category. A
new `GET /foyers/:id/monthly-totals` gives the analyses their chart for a member, or for all.

## Design Decisions

- **`recordedByUserId` is the member** (principle III): it exists on every transaction, no migration.
- **The analyses stop asking for whole dashboards** only to draw incomes and expenses: up to twelve
  requests become one, and the balances, which belong to the foyer, are left out of a member's view.
- **The choice lives in the address** (FR-002), so links from the analyses to the list carry it.
- **Always combined with the foyer's id**: another foyer's member simply matches nothing (FR-003).

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Sums by the database, in cents; members add up to the foyer (SC-001, tested). |
| II. Real vs. Projected | Recorded amounts only, as before. |
| III. Household & Member Integrity | Relies on it. |
| IV. Accessibility | A labelled native select. |
| V. Simplicity | Hidden for a single member; no comparison screen. |

**Result**: PASS.

## Tests

`backend/tests/integration/member-filter.test.ts`, `frontend/tests/unit/AnalysesPage.test.tsx`,
`TransactionsList.test.tsx`.
