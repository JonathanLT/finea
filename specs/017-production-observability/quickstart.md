# Quickstart: Observabilité en production

No UI and no new API endpoint ship with this feature (research.md Decision 6) — validate
directly against the backend process and the `signalements` table.

## Prerequisites

- Backend running locally (`cd backend && npm run dev`), `DATABASE_URL` pointing at a dev
  Postgres with the migration for the new `Signalement` model applied
  (`npx prisma migrate dev`).
- A Prisma Studio or `psql` session open on the same database, to inspect the
  `signalements` table (`npx prisma studio`, from `backend/`).

## Scenario 1 — General application error (US2, FR-002/FR-009)

1. Trigger an unhandled error on any existing route (e.g. temporarily make a request that
   causes a non-`HttpError`/`ZodError` throw, per the test environment used in spec.md's
   Independent Test for US2 — or run the equivalent integration test once implemented).
2. **Expect**: the HTTP response is unchanged (existing `errorHandler` 500 behavior); a
   new row appears in `signalements` with `severity = "erreur"`, `occurrenceCount = 1`.
3. Repeat the same error a second time. **Expect**: the existing row's `occurrenceCount`
   becomes `2` and `lastSeenAt` advances — no second row (FR-003/SC-006).

## Scenario 2 — Financial-calculation failure (US1, FR-001)

1. In a test environment, force a balance/projection/recurring-generation call to hit the
   `FinancialCalculationError` path (research.md Decision 4) — e.g. feed it a state that
   fails the finite-integer assertion.
2. **Expect**: a `signalements` row with `severity = "financier"`, `operation` identifying
   which calculation failed, and `detail` containing enough technical detail to identify
   the cause without reproducing the problem (SC-004).

## Scenario 3 — Performance degradation (US4, FR-006)

1. In a test environment, send ~50 normal-speed requests to one route to establish a
   rolling baseline, then one request artificially delayed well past both the relative
   (3×) and absolute (1000 ms) thresholds (research.md Decision 5).
2. **Expect**: a `signalements` row with `severity = "performance"` for that route,
   `detail` stating the observed duration vs. the baseline.

## Scenario 4 — Foyer-scoped error without data leakage (US3, FR-005)

1. Trigger an unhandled error during a request scoped to a specific foyer (e.g. a
   transaction-creation request).
2. **Expect**: the row's `foyerId` matches that foyer's id and/or `recordReference`
   identifies the record, but `detail` contains no other foyer's data — inspect the row
   directly to confirm no unrelated foyer id or content appears in it.

## Scenario 5 — Foyer-independent error (Edge Case, FR-009)

1. Temporarily make `server.ts` throw before any request is handled (simulating a startup
   failure), or trigger an `unhandledRejection` outside a request.
2. **Expect**: a `signalements` row is still created (`severity = "erreur"`), with
   `foyerId = null`.

## Scenario 6 — Access restricted to the operating team (FR-007)

Confirm by code inspection, not by a running test: no route under `backend/src/modules/`
reads from `signalements` — `grep -r "signalement" backend/src/modules` should only match
the capture call sites (error handler, timing middleware), never a route handler reachable
by `requireFoyerMember`/`requireFoyerAdmin`. Access is direct-database only.

## Out of scope for this quickstart

Retention (FR-008) is satisfied by the absence of any deletion code (research.md
Decision 7) — there is nothing to run to "prove" a non-deletion; code review is the check.
