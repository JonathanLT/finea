# Implementation Plan: Remise à zéro du foyer

**Branch**: `041-foyer-reset` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`POST /api/foyers/:foyerId/reset` (admin, 204) empties the foyer in one database transaction. The button
is on the household page, next to leaving and deleting, behind `ConfirmDialog`.

## Design Decisions

- **Empty the foyer rather than recreate it**: ids, members, invitations and links stay valid.
- **Lock the foyer row first** (`FOR UPDATE`): every insert that references it waits, so nothing recorded
  meanwhile is half deleted or makes the deletion of an account fail.
- **Cascades do the rest**: receipts go with transactions, goal entries with goals.
- **The activity stays** (014: entries cannot be deleted). The reset is logged as `foyer updated` with
  `details.reset`, like `restored` for recurring rules: no migration.
- **`sent_notifications` keys of the foyer go** (FR-007).
- **A required checkbox** in the dialog, checked by the browser: `ConfirmDialog` does not change.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | All or nothing; the balance is 0 afterwards, tested. |
| II. Real vs. Projected | Rules go too, so nothing is projected any more. |
| III. Household & Member Integrity | Admin only, one foyer only; tested with a second foyer. |
| IV. Accessibility | Native dialog and labelled checkbox; the text says what happens. |
| V. Simplicity | One route, one dialog, no new table nor dependency. |

**Result**: PASS.

## Tests

`backend/tests/integration/reset-foyer.test.ts`, `frontend/tests/unit/MembersList.test.tsx`.
