# Implementation Plan: Langue de l'application

**Branch**: `020-member-language` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A small `t()` in `frontend/src/lib/i18n.ts` and its counterpart `translate()` in
`backend/src/lib/i18n.ts`, one dictionary per language in each `src/locales/`, and a nullable
`User.language`.

## Design Decisions

- **No i18n library**: the platform already has plurals (`Intl.PluralRules`), numbers, currencies
  and dates. What is left is a lookup and a replacement, about 20 lines.
- **The French text is the key**: `t("Mois suivant")`. The code stays readable, and there is no
  French dictionary to maintain. TypeScript refuses an unknown key, or a dictionary with a missing
  one.
- **Plurals**: `"{count} mois|{count} mois"`, one form before the bar, the other after. Enough for
  these six languages; a language with more plural forms (Polish, Arabic) would need more.
- **To add a text**: write `t("…")`, then the entry in the five files of `src/locales/`; the
  compiler lists those that are missing. **To add a language**: one dictionary in each `src/locales/`
  and one line in each `lib/i18n.ts`.
- **Changing language reloads the page**: some labels are translated when their module loads. The
  dictionaries are loaded on demand, so that each member only downloads their own.
- **Server messages**: the app sends `Accept-Language`; `HttpError` carries the French key and its
  parameters, translated by the error handler. Emails use `User.language`.
- **`language` is null until chosen**: the first sign-in then stores the browser's language, which
  the emails need.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts stay integers in the database; only their display changes. |
| II. Real vs. Projected | The words that mark an estimate are translated like the others. |
| III. Household & Member Integrity | A preference of the member, without effect on the others. |
| IV. Accessibility | `<html lang>` follows the choice; each language is named in its own words. |
| V. Simplicity | One field in the settings, and one on the sign-in page. |

**Result**: PASS.

## Tests

`frontend/tests/unit/i18n.test.ts`, `backend/tests/unit/i18n.test.ts`,
`backend/tests/integration/currency-and-language.test.ts`.
