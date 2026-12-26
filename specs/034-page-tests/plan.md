# Implementation Plan: Tests des écrans

**Branch**: `034-page-tests` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One test file per page that had none, with the tools already installed: Vitest, Testing Library, and a
spy on the API client, as the existing page tests do.

## Design Decisions

- **Spies on the typed `*Api` objects**, not on `fetch`: the compiler then checks the answers a test gives.
- **Queries by role and label**: a control without an accessible name fails its test (principle IV).
- **`tests/fixtures.ts`** holds the foyer, the members and an empty month, which every page needs.
- **A last test lists `src/pages/`** and fails for a page that no test imports (SC-001).

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts shown are compared with those given, in cents. |
| II. Real vs. Projected | The dashboard test checks both labels. |
| III. Household & Member Integrity | Admin-only controls are checked as absent for a member. |
| IV. Accessibility | Everything is found by its role and name. |
| V. Simplicity | No new dependency. |

**Result**: PASS.
