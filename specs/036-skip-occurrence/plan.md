# Implementation Plan: Sauter une échéance

**Branch**: `036-skip-occurrence` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A rule already keeps a cursor, `lastGeneratedUntil`: every occurrence up to it is dealt with. Skipping
the next one moves the cursor onto it without recording anything.

## Design Decisions

- **No new column nor table.** The generation never goes past today, so a cursor after today can only
  come from a skip: what lies between the two is what was skipped, and moving the cursor back restores it.
- **Everything else follows by itself**: the dashboard, alerts, emails, everyday spending and the
  recognition of statement rows all start from that cursor (FR-002).
- **The page sends the date it shows**, and the server refuses if it is no longer the next one: neither a
  day that went by nor another member's click can skip a different one.
- **No confirmation**: it can be undone from the same menu.
- **A change of frequency moves the cursor back** (edge case): the occurrences are no longer the same.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Deterministic; SC-002 is a test. |
| II. Real vs. Projected | Only what is planned changes, never what is recorded. |
| III. Household & Member Integrity | Versioned like every change to a rule, and logged. |
| IV. Accessibility | Existing menu; the skipped dates are written, not coloured. |
| V. Simplicity | Two routes, no screen. |

**Result**: PASS.

## Tests

`backend/tests/integration/skip-occurrence.test.ts`, `frontend/tests/unit/RecurringRulesList.test.tsx`.
