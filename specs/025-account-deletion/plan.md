# Implementation Plan: Suppression de son compte

**Branch**: `025-account-deletion` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`DELETE /api/auth/me` deletes the foyers that the member is alone in and leaves the others, with the
functions that already do it one at a time (`deleteFoyer`, `leaveFoyer`), then blanks the user row
and ends every session. The settings page offers it, and the list of foyers when it is empty.

## Design Decisions

- **The row is blanked, not deleted**: transactions, recurring rules, goals and imports of a shared
  foyer refer to it. Making those five columns nullable would touch every query that reads them, for
  a row that holds nothing personal any more. No migration.
- **All the foyers are checked before the first one is touched**: a refusal leaves everything as it
  was. Each function then checks again for its own foyer.
- **`—` as a first name**: an export names who recorded each transaction, in any language.
- **An address in `.invalid`**: unique, and by definition never deliverable.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No amount of a remaining foyer changes; tested. |
| II. Real vs. Projected | Recurring rules of a shared foyer keep running. |
| III. Household & Member Integrity | A shared foyer always keeps an administrator; tested. |
| IV. Accessibility | The same confirmation dialog as elsewhere; axe run on the three pages. |
| V. Simplicity | One route, one component, no new table nor column. |

**Result**: PASS.

## Tests

`backend/tests/integration/delete-account.test.ts`.
