# Implementation Plan: Observabilité en production

**Branch**: `017-production-observability` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/017-production-observability/spec.md`

## Summary

Give the team operating Finéa visibility into production health — financial-calculation
failures, general application errors, and performance degradation — without building any
new user-facing surface, new dependency, or new authorization concept. Extends the
existing catch-all branch of `backend/src/middleware/errorHandler.ts` (and two new
process-level handlers in `server.ts`, for errors outside any request) to classify and
persist each failure as a `Signalement` row, grouped by a stable fingerprint so repeated
occurrences of the same problem update one row (`occurrenceCount`) instead of flooding the
team. A small in-memory per-route latency baseline flags performance degradation the same
way. The team reads `signalements` directly from the database — no new API route or UI is
introduced, since no foyer member may access this data (FR-007) and the spec itself scopes
this feature's audience to the internal team, not households (Assumptions).

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 LTS (backend only) — same as the
existing codebase. No frontend change (Clarification 1: server-side only this iteration).

**Primary Dependencies**: No new dependency. Reuses Express 4 (existing middleware chain),
Prisma 5 (new `Signalement` model on the existing Postgres connection), and plain
`console.error` for notification (research.md Decisions 1 and 3) — deliberately not
adding a logging/APM library (pino, winston) or an error-tracking SDK (Sentry/GlitchTip)
for what this app's current scale needs.

**Storage**: PostgreSQL (existing database); one new table, `signalements`
(data-model.md), following the same "new table, no existing-table change" pattern as
`ImportBatch` (011).

**Testing**: Vitest + Supertest — same tooling as the existing suite. Unit tests for the
fingerprint/upsert logic and the `FinancialCalculationError` assertions (Constitution I:
money-math-adjacent logic requires a correctness test before merge); integration tests
driving requests through the extended `errorHandler` and the timing middleware.

**Target Platform**: Web (existing Node.js backend) — this feature adds no new deployment
target. The spec assumes the team already operates *some* production instance of Finéa;
provisioning that instance is out of scope here, as is any hosting/CI change (none exists
in this repo today).

**Performance Goals**: Capture and notification happen synchronously at the moment of
failure (in-process, no polling/batch job), so SC-001 (5 min) and SC-002/SC-003 (15 min)
are met by construction — actual latency is on the order of seconds, not minutes.

**Constraints**: No cross-foyer data may appear in one signalement (FR-005) — only a
`foyerId` reference and a `recordReference`, never another record's fields (Constitution
III). No signalement may be reachable by a foyer member — enforced by having no HTTP route
expose this data at all, not by a permission check (research.md Decision 6). Grouping has
no time window — identical fingerprint always updates the same row (Clarification 3). No
resolution/status field is introduced (Clarification 2). Retention is "at least 30 days,"
satisfied by never deleting (research.md Decision 7) — no pruning job in this iteration.

**Scale/Scope**: Household-scale, single backend instance — same as the rest of the app.
The in-memory latency baseline (research.md Decision 5) is an accepted single-instance
simplification; it would need to move to a shared store only if the app scaled to multiple
instances, which it is not planned to do here.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applicability | Assessment |
|---|---|---|
| I. Financial Accuracy & Data Integrity | Directly implements this principle | FR-001 exists specifically to catch financial-calculation failures. The new `FinancialCalculationError` and its finite-integer assertions (research.md Decision 4) are themselves money-math-adjacent logic and MUST ship with a unit test proving they fire on known bad inputs and stay silent on known good ones, per the constitution's existing quality gate — they must also be proven *not* to change any calculation's actual output (pure observation). |
| II. Real vs. Projected Data Separation | Not applicable | This feature does not touch the real/projected transaction distinction; it only observes failures in the code that already enforces it. No new logic reads or writes `Transaction`/`RecurringRule` data. |
| III. Household & Member Data Model Integrity | Directly implements this principle | FR-005/FR-007: a signalement may reference one `foyerId` by id only, never another foyer's data, and no foyer member — regardless of role — can reach `signalements` through any route, because none is created (research.md Decision 6). This is a stricter form of scoping than "gated by `requireFoyerAdmin`": no app-level access path exists at all. |
| IV. Accessibility & Inclusive Communication | Not applicable | This feature produces no UI (Clarification 1/Assumptions) — nothing for an end user to perceive, so no WCAG/color/tabular-figure requirement applies. The existing user-facing error message (`errorHandler`'s 500 response text) is unchanged. |
| V. Simplicity & Editorial Restraint | Applies to the whole design | Every research.md decision (1, 3, 6, 7 especially) explicitly chose the smallest mechanism over a more general one: no new dependency, no pluggable notification interface, no new "staff" role, no pruning job — each justified by what the spec actually asks for, not speculative future needs. |

**Result (pre-design)**: PASS — no violations.

**Post-design re-check**: data-model.md's single new model (`Signalement`) adds no field
that exposes another foyer's data (`foyerId` and `recordReference` are references only —
Principle III); its `fingerprint` unique constraint is what makes FR-003's grouping
correct at the database level, not just in application code. No contract was produced in
Phase 1 (research.md Decision 6 — purely internal, no external interface), which is the
expected "skip if purely internal" outcome, not an omission. Complexity Tracking below is
intentionally empty — no new dependency, no new role, no new table beyond the one the spec
itself requires.

## Project Structure

### Documentation (this feature)

```text
specs/017-production-observability/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

No `contracts/` directory: this feature introduces no external interface (no new API
route, no UI) — research.md Decision 6.

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma                    # adds Signalement model (data-model.md); no existing model changes
├── src/
│   ├── lib/
│   │   └── financialCalculationError.ts # NEW: FinancialCalculationError class (research.md #4)
│   ├── modules/
│   │   ├── dashboard/                    # existing, adds finite-integer assertions at calculation boundaries, throwing FinancialCalculationError on violation
│   │   ├── recurring-rules/              # existing, generation.service.ts adds the same assertions
│   │   └── observability/                # NEW
│   │       ├── signalements.service.ts       # upsert-by-fingerprint, fingerprint construction, notifySignalement()
│   │       └── performance-baseline.ts        # in-memory rolling per-route latency window + degradation check (research.md #5)
│   ├── middleware/
│   │   └── errorHandler.ts               # extended: classifies + captures a Signalement in the existing catch-all branch, before the unchanged 500 response
│   └── server.ts                         # adds process.on("uncaughtException"/"unhandledRejection") capture, and mounts the timing middleware ahead of routes
└── tests/
    ├── integration/                      # errorHandler capture + grouping, process-level handler capture, performance-baseline trigger, foyer-scoping of a signalement
    └── unit/                             # fingerprint construction, FinancialCalculationError assertions (known good/bad inputs), rolling-baseline threshold math

frontend/                                 # UNCHANGED — no file added or modified (Clarification 1)
```

**Structure Decision**: Extends the existing backend-only; no frontend change. One new
module, `observability`, alongside the existing ones in `backend/src/modules/`, plus one
new shared error class in `backend/src/lib/` (next to the existing `httpError.ts`). The
only change to an existing file outside `observability/` is `errorHandler.ts` (extended,
not replaced) and `server.ts` (two new process handlers + one middleware mount); the
`dashboard` and `recurring-rules` modules each gain a small assertion at their calculation
boundary, nothing else. No new top-level project, no new frontend code.

## Complexity Tracking

> No Constitution Check violations were found; this table is intentionally empty.
