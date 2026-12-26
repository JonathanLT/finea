# Implementation Plan: Plusieurs comptes et virements

**Branch**: `033-accounts-transfers` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A new `accounts` table, and two nullable columns on transactions and recurring rules: `accountId` and,
for the new type `transfer`, `toAccountId`. Null is the main account, which is the foyer itself: its
opening balance stays where it is.

## Design Decisions

- **Null for the main account**: nothing to migrate, so no balance can move (FR-006, SC-001), and what
  an older copy of the app sends offline still lands in the right place.
- **A transfer is a transaction of a third type**, not a table of its own: search, edition, receipts,
  recurrence, offline entry, export and undo come for free. Every total already asks for one type,
  `income` or `expense`, so transfers stay out of them (FR-004).
- **One function gives the balances**: `accountBalances` sums the movements of every account; the
  foyer's balance is the sum of those that are not savings. `effectCents` says what one planned
  movement will do to it, for the projection and the overdraft alert.
- **No income or expense on a savings account** (FR-003): "what will remain at the end of the month"
  then needs no filter by account anywhere else.
- **Imports compare within one account**, a transfer standing for an expense of one side and an income
  of the other. In a bank's file, "Virement" in the type column is a means of payment, not our type.
- **Hidden until needed**: the fields, the filter and the card only show from a second account on.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Integer cents, one function, tests on conservation; one currency. |
| II. Real vs. Projected | Planned transfers are listed as upcoming like the rest. |
| III. Household & Member Integrity | Accounts checked against the foyer on every write; logged. |
| IV. Accessibility | A transfer reads "de … vers …", without relying on a colour or a sign. |
| V. Simplicity | Nothing changes for a foyer with one account. |

**Result**: PASS.

## Tests

`backend/tests/integration/accounts.test.ts`, `frontend/tests/unit/AccountSettings.test.tsx`,
`TransactionForm.test.tsx`.
