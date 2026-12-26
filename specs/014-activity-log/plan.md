# Implementation Plan: Journal d'activité

**Branch**: `014-activity-log` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One table, `activity_entries`, one function, `logActivity(tx, …)`, called by the services that
change something, `GET /api/foyers/:foyerId/activity`, a page, and the last three entries on the
dashboard.

## Design Decisions

- **Same database transaction as the change**: `logActivity` takes the transaction's client, so an
  entry exists if and only if the change does.
- **Self-contained entries**: the actor's name and what identifies the element are copied into the
  entry, without a foreign key to either. They survive both (FR-005, FR-006).
- **Facts, not sentences**: the entry holds an action, a subject and details; the app words them in
  the reader's language (`frontend/src/lib/activity.ts`).
- **What is not logged**: transactions created by a recurring rule, since nobody made them; the rule
  itself is logged. An import is one entry (FR-003).
- **Beyond the spec**: budgets, receipts, currency, foyer name, new admins and arrivals are logged
  too, with the same function.
- **Paging**: 30 entries at a time, by date rather than by offset, so that a new entry does not
  shift the next page.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No calculation. Adds traceability to every change of an amount. |
| II. Real vs. Projected | Not affected. |
| III. Household & Member Integrity | Scoped to the foyer and readable by its members only; deleted with it. |
| IV. Accessibility | Each entry is a sentence; the icon is decorative. |
| V. Simplicity | Read-only list, without filters. Neutral wording: who did what, no judgement. |

**Result**: PASS.

## Tests

`backend/tests/integration/activity-log.test.ts`.
