# Quickstart: Filtered Row Count on Transaction Lists

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). The endpoint shape is in [contracts/api.yaml](./contracts/api.yaml) (this
feature's own addition) plus the existing 002 contract for the unchanged list/record/edit/
delete endpoints; the derived count value is in [data-model.md](./data-model.md).

## Prerequisites

- A running Finéa backend and frontend with Transaction Tracking already in place.
- A foyer with at least one member, and a mix of expense and income transactions across more
  than one category and date.

## Setup

No migration — this feature adds no schema change (data-model.md). Just run the stack as
usual:

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

### 1. Unfiltered count matches each page's own scope (User Story 1, FR-001–FR-003)

1. `GET /api/foyers/:id/transactions/count` with no filters. **Expect**: `200`; `count` equals
   the foyer's total number of transactions.
2. `GET /api/foyers/:id/transactions/count?type=expense`. **Expect**: `count` equals only the
   expenses — this is what the "Dépenses" page displays.
3. `GET /api/foyers/:id/transactions/count?type=income`. **Expect**: `count` equals only the
   income — this is what the "Revenus" page displays.
4. In the browser, open "Transactions" on a foyer with more than 50 transactions (more than one
   infinite-scroll page). **Expect**: the displayed count equals the total from step 1, not the
   50 rows initially loaded on screen (FR-002).

### 2. Count tracks combined filters (User Story 2, FR-004–FR-005, FR-007)

1. `GET /api/foyers/:id/transactions/count?category=alimentation&dateFrom=2026-01-01&dateTo=2026-01-31`.
   **Expect**: `count` equals only January "Alimentation" transactions.
2. In the browser, apply the same category and date range on the "Transactions" page.
   **Expect**: the displayed count updates to match step 1's value, with no page reload.
3. Apply a filter combination matching nothing (e.g., an unused category plus a date range with
   no transactions). **Expect**: `count: 0`; the page's existing empty-state message and a `0`
   count are both shown.

### 3. Count follows the viewing member's own changes (User Story 3, FR-006)

1. Note the displayed count on "Transactions" with no filter.
2. Record a new transaction. **Expect**: the displayed count increases by one without a manual
   reload (`reload()` path, research.md #4).
3. Edit that transaction's category so it no longer matches an active category filter.
   **Expect**: the displayed count decreases by one once that filter is applied.
4. Delete a transaction matching the active filters. **Expect**: the displayed count decreases
   by one.

### 4. A failed count fetch never shows a wrong number (Edge Cases, research.md #5)

1. Simulate the count request failing (e.g., block `GET .../transactions/count` in devtools)
   while the rows request still succeeds. **Expect**: the transaction rows render normally; no
   count is displayed (not `0`, not an error banner).

## Out of scope for this quickstart

Live updates reflecting another foyer member's changes while this member's page stays open are
out of scope (Clarification Q2) — not exercised here; a page reload or filter change is the
documented way to pick those up.
