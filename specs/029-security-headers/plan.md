# Implementation Plan: Protection du navigateur

**Branch**: `029-security-headers` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A middleware in `backend/src/app.ts` sets the headers common to every answer; the page itself gets its
content policy where it is served (`backend/src/lib/frontend.ts`, 028).

## Design Decisions

- **No `helmet`**: five fixed headers, and the policy must be written by hand anyway.
- **The inline script of `index.html` is allowed by its hash**, computed from the file at startup: it
  sets the theme before the first paint, and a separate file would be missing offline.
- **No `unsafe-inline`, even for styles**: React sets them through the DOM, which the policy allows.
- **The content policy goes with the page only**: on a PDF receipt, it would stop some viewers.
- **HTTPS is remembered for a year, without subdomains**: the domain may have others.

## Constitution Check

| Principle | Assessment |
|---|---|
| I, II. Figures | Not concerned. |
| III. Household & Member Integrity | A foreign page can neither read nor drive the app. |
| IV. Accessibility | No visible change. |
| V. Simplicity | No dependency, no setting. |

**Result**: PASS.

## Tests

`backend/tests/integration/production.test.ts`; every page opened in the production build.
