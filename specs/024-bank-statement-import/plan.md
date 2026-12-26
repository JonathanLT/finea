# Implementation Plan: Import d'un relevé bancaire

**Branch**: `024-bank-statement-import` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The two import endpoints of 011 recognize a bank's file by its header, with nothing to choose first.
`ofx-parser.ts` or `statement-parser.ts` reads it, `label-classification.ts` gives each label a category,
`detectKnownTransactions` leaves out what the foyer already recorded. The preview returns `labels`,
the confirmation receives `categories` and `verify`. No table, no column, no dependency is added.

## Design Decisions

- **Columns found by name, not one format per bank**: the header is the first line that names a date
  and an amount (or a debit and a credit). The names come from public samples and documentation of
  about fifteen banks, in the six languages of the app.
- **OFX read by its tags, without a library**: six tags are enough, and the same function reads
  version 1, which leaves them open, and version 2, which is XML.
- **The sign decides, never a guess**: without a negative amount, two columns or a Type column, the
  file is refused with what to add.
- **Categories are learned from the transactions themselves**: a label is compared without its dates,
  numbers, case and accents. Editing a transaction is enough to correct what was learned. "Autres"
  means "not sorted", so it is never learned.
- **Four days of tolerance, only against what members or recurring rules recorded**: a bank books a
  payment after the purchase. Against an earlier import, the date must be the same: two statements in
  a row may hold the same bus fare.
- **One analysis for the preview and the confirmation**: both run the same function on the same text,
  which the browser sends twice; nothing is stored in between.
- **The statement verifies what it holds, if the member agrees**: 002 defines "verified" as compared
  with the bank, which is what the import just did. Undoing the import leaves verified what it had
  confirmed: remembering those transactions would take one more table to save a click.
- **Import before balance in the first steps**: a past transaction added after the balance was given
  changes it. For the same reason the result shows the new balance next to "Ajuster le solde".

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts in cents, never converted; ambiguous files are refused; each rule has a test with known inputs. |
| II. Real vs. Projected | Imported rows are real transactions; a planned occurrence only prevents a double. |
| III. Household & Member Integrity | Admins only, as in 011; a foyer only learns from its own transactions. |
| IV. Accessibility | One labelled native select per label; axe run on the preview and the result, light and dark. |
| V. Simplicity | No format to choose, no mapping screen. |

**Result**: PASS.

## Tests

`backend/tests/unit/statement-parser.test.ts` (thirteen banks), `backend/tests/unit/ofx-parser.test.ts`,
`backend/tests/integration/import-statement.test.ts`, `frontend/tests/unit/ImportData.test.tsx`.
