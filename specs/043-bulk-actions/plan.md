# Implementation Plan: Actions en masse sur les transactions

**Branch**: `043-bulk-actions` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

The three lists are one page, `TransactionsList.tsx`. It gains a set of selected ids and a sticky
`SelectionBar.tsx`, whose actions call the existing routes once per transaction. Frontend only.

## Design Decisions

- **No bulk route**: the routes for one transaction already check the foyer and the version, keep the linked goal
  right and write the activity log (FR-006). A bulk route would repeat all this. The cost is one request per
  transaction, sent five at a time so that the server's database connections are not exhausted.
- **Not atomic**: what succeeds stays, what fails stays selected with its reason (FR-007).
- **Only ids are kept**: the transactions come from the loaded list, so their versions are always the latest, and a
  row that leaves the list leaves the selection.
- **"Select all" loads the whole filtered list**: the selection is never larger than what is on screen (SC-002).
- **Refresh through `sentTransactions`**, like `RecordDialog`: the page reloads with the filters of that moment, not
  those of when a long action began.
- **Already verified rows are skipped**: no version nor log entry for nothing.
- **Row menu hidden while selecting**: its place goes to the checkbox on a phone.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No calculation changes. Amount and type cannot be edited in bulk. Copies keep the exact cents. |
| II. Real vs. Projected | Only recorded transactions can be selected. |
| III. Household & Member Integrity | Every request goes through `requireFoyerMember` and the version check. |
| IV. Accessibility | Native checkboxes with names, 44 px targets, existing `Menu` and `Modal`, errors as `role="alert"`. |
| V. Simplicity | Nothing more on screen until "Sélectionner" is pressed. No new dependency. |

**Result**: PASS.

## Tests

`frontend/tests/unit/TransactionsList.test.tsx`: selection, select all beyond the first page, partial failure,
partial edit, copies, deletion only once confirmed. Then the browser, on a wide and a narrow screen.
