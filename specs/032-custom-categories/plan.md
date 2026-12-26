# Implementation Plan: Catégories personnalisées

**Branch**: `032-custom-categories` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The `category` columns become plain text holding either a key of the app ("logement") or the id of a row
of the new `categories` table. `foyerCategories(foyerId)` answers every question about both: does it
match the type, what is its name, can it have a budget.

## Design Decisions

- **One text column, not a second nullable one**: every group-by, filter and budget keeps working as it
  is. The database no longer checks the value; the one function that every write goes through does.
- **Deleting hides** (`archivedAt`): past transactions keep their category and its name (FR-004), and the
  same name brings it back. Rows are never removed, so the activity log can always name them.
- **An archived category is accepted by the server**: an entry noted offline must not be lost.
- **They travel with the list of foyers**, which the layout already loads: no request more per page.
- **On the page, they join the existing tables** `CATEGORY_LABELS` and `CATEGORIES_BY_TYPE`, set by the
  layout as the currency is. Twenty-five places keep their code.
- **Three chart colours, in turn**, computed to stay apart from the nine others with a colour vision
  deficiency; beyond three, the name next to the colour tells them apart (principle IV).

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No amount moves; totals compared before and after the migration. |
| II. Real vs. Projected | Projections treat them like the others. |
| III. Household & Member Integrity | Checked against the foyer on every write; logged. |
| IV. Accessibility | Names always next to colours; dialogs already used elsewhere. |
| V. Simplicity | Answers "Où va mon argent ?"; no icon nor colour picker. |

**Result**: PASS.

## Tests

`backend/tests/integration/custom-categories.test.ts`, `frontend/tests/unit/CategorySettings.test.tsx`,
`insights.test.ts`.
