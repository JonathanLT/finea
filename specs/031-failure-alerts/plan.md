# Implementation Plan: Alerte en cas de panne

**Branch**: `031-failure-alerts` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`captureSignalement`, where every incident already goes through, emails `ALERT_EMAIL` when the incident
was not reported in the last 24 hours. One new column, `signalements.notifiedAt`.

## Design Decisions

- **The column is set before sending, in one conditional update**: two requests that fail together send
  one email. It is put back if the email fails, so that the next error tries again.
- **Not awaited**: the member gets an answer first (FR-004).
- **The email gives the operation, the number of times and the reference**, never `detail`, which may
  quote data (FR-003).
- **In French only**: it goes to whoever runs the server, not to a member.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | A calculation that fails its own check is known the same day. |
| III. Household & Member Integrity | No personal data leaves by email. |
| II, IV, V | No screen; one variable, one column. |

**Result**: PASS.

## Tests

`backend/tests/integration/failure-alerts.test.ts`.
