# Implementation Plan: Entretien technique

**Branch**: `039-technical-upkeep` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One range endpoint in place of 12 calls, then Express 4 → 5, ESLint 8 → 10 and Prisma 5 → 6 → 7, each one
followed by every check.

## Design Decisions

- **`computeMonthlyOverviews`** does once what does not depend on the month (recurring transactions,
  today's balances, active rules); a single month is a range of one, so both can only agree (FR-002).
- **Prisma 7, not 8**: 8 drops `@prisma/client` and changes every query. 7 is the last with it.
- **Prisma 7 no longer reads `.env`**: `src/lib/prisma.ts` does, at the moment Prisma used to. Nothing
  changes for whoever starts the app, and the installed one has no `.env`.
- **`npm install` generates the client** (`postinstall`): Prisma 7 stopped doing it by itself, and a new
  installation would not start.
- **The generator stays `prisma-client-js`**, so that 27 files keep their imports.
- **ESLint**: the same rules in the new format, plus those that `recommended` gained (FR-004).

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts compared before and after on the demo household, and by a test. |
| II. Real vs. Projected | Unchanged. |
| III. Household & Member Integrity | The new route checks the membership like the others. |
| IV. Accessibility | No visible change. |
| V. Simplicity | Less code to call; no new option. |

**Result**: PASS.

## Tests

Every existing one, and `backend/tests/integration/dashboard-range.test.ts`.
