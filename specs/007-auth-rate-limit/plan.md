# Implementation Plan: Rate Limits on Public Authentication Routes

**Branch**: `007-auth-rate-limit` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

One middleware file, `backend/src/middleware/rateLimit.ts`, applied in `auth.routes.ts`. No
table, no frontend change: the forms already show the API's `message`.

## Design Decisions

- **Dependency**: `express-rate-limit`. Counting is a few lines, but grouping IPv6 addresses
  by subnet (one subscriber owns billions of them) and forgetting old entries are not.
- **Counters**: in the process's memory. They restart from zero with the backend, and several
  instances would each count on their own; a shared store would be needed then.
- **Email limit**: runs after the IP limit, counts known and unknown emails alike, and answers
  the route's usual 204. It sets no rate-limit header, which would give it away.
- **Proxy**: `TRUST_PROXY_HOPS` sets Express's `trust proxy`. Unset, `X-Forwarded-For` is
  ignored, since anyone can forge it. It must be set behind a proxy: otherwise all users share
  the proxy's address, hence one limit.
- **Tests**: the limits stay on; `tests/setup.ts` empties the counters before each test.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Not affected. |
| II. Real vs. Projected | Not affected. |
| III. Household & Member Integrity | Not affected: memberships and roles are untouched. |
| IV. Accessibility | The 429 message appears in the forms' existing `role="alert"`. |
| V. Simplicity | One middleware file; the message says when to try again, without blame. |

**Result**: PASS.
