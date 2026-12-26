# Implementation Plan: Devise du foyer

**Branch**: `021-foyer-currency` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One column, `Foyer.currency` (ISO 4217, `EUR` by default). The frontend's `lib/currency.ts` holds
the currency of the foyer on screen and formats every amount with `Intl.NumberFormat`.

## Design Decisions

- **Storage unchanged**: every amount stays an integer number of hundredths, whatever the currency.
  No migration of amounts, no change in any calculation. ¥1,500 is stored as 150000.
- **Limit**: the columns are 32-bit integers, hence 21 million per amount. Comfortable in euros,
  low for some currencies without cents; `backend/src/lib/currency.ts` says when to move to
  `BIGINT`.
- **Validated by the platform**: `Intl.supportedValuesOf("currency")` and the currency's own number
  of decimals, so there is no list to maintain on the server.
- **No conversion**: it would need rates, dates and rounding rules, and would rewrite recorded
  facts. The confirmation says that only the symbol changes.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | The currency is explicit in every layer: column, API, display, export. Principle I named the euro; the constitution was amended to "the foyer's currency" (1.1.0). |
| II. Real vs. Projected | Not affected. |
| III. Household & Member Integrity | Belongs to the foyer; admins only. |
| IV. Accessibility | Tabular figures and explicit symbol, as before. |
| V. Simplicity | One field at creation and in the settings. |

**Result**: PASS, with constitution 1.1.0.

## Tests

`backend/tests/integration/currency-and-language.test.ts`, `backend/tests/integration/exports.test.ts`.
