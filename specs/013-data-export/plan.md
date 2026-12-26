# Implementation Plan: Export de données

**Branch**: `013-data-export` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`GET /api/foyers/:foyerId/exports/:kind` returns a CSV file: `transactions` (with an optional
period), `recurring-rules`, `savings-goals`, and `template`, an example to fill in and import. A
card in the settings downloads them.

## Design Decisions

- **The import reads what the export writes**: both use `TRANSACTION_COLUMNS` (011). The import was
  made tolerant for this: labels in any of the six languages, `;` `,` or tab, decimal comma or
  point, `31/12/2026` or `2026-12-31`, UTF-8 or Windows-1252.
- **Opens in a double click**: Excel expects the separators of its own language, so the file follows
  the member's: `;` and a decimal comma, or `,` and a point in English. A byte order mark keeps the
  accents.
- **Dates as `2026-12-31`**: every spreadsheet reads them, none swaps day and month.
- **No formula injection**: a text starting with `=`, `+`, `-` or `@` gets a leading `'`, which the
  import removes.
- **Savings goals**: one row per contribution or withdrawal; a goal without any still has a row.
- **`lib/csv.ts`, no dependency**: writing CSV is 20 lines. Reading it is not, hence `csv-parse`
  for the import.
- **Built in memory**: fine for the tens of thousands of rows of a household.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts are formatted from integer cents; a test imports an exported file again and compares. |
| II. Real vs. Projected | Only recorded transactions are exported. |
| III. Household & Member Integrity | `requireFoyerMember`, and every query is scoped to the foyer. |
| IV. Accessibility | Labelled fields and buttons; the currency is in the column's header. |
| V. Simplicity | Three buttons and two optional dates. |

**Result**: PASS.

## Tests

`backend/tests/integration/exports.test.ts`, `backend/tests/unit/csv-parser.test.ts`.
