# Implementation Plan: Transaction Tracking

**Branch**: `002-transaction-tracking` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-transaction-tracking/spec.md`

## Summary

Let any member of a foyer record a money movement (expense or income) with an amount,
category, and date; let any member view and filter the foyer's shared transaction history;
let any member edit or delete any transaction (rejecting a stale edit/delete as a conflict);
and let any member mark a transaction verified or un-verified. Built as new modules in the
existing Express/TypeScript API and React/Vite frontend from the Foyer & Members feature,
reusing its auth/session/foyer-membership infrastructure unchanged.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 LTS (backend); TypeScript 5.x with React
19 (frontend) — same as the existing codebase

**Primary Dependencies**: Express 4 + zod (validation) + Prisma 5 (ORM/migrations) on the
backend, reusing the existing `requireAuth`/`requireFoyerMember` middleware and session
setup; React 19 + Vite + React Router + Tailwind CSS on the frontend, reusing existing
layout, `AppHeader`, and docs/DESIGN.md design tokens — no new dependency is introduced by this
feature

**Storage**: PostgreSQL (existing database); a new `transactions` table referencing the
existing `foyers` and `users` tables

**Testing**: Vitest + Supertest for backend contract/integration/unit tests; Vitest + React
Testing Library for frontend component tests — same tooling as the existing suite

**Target Platform**: Web (responsive desktop/tablet/mobile browser, per docs/DESIGN.md §11); no
native mobile app in this feature

**Project Type**: Web application (existing separate backend API + frontend SPA)

**Performance Goals**: Transaction list/filter/record/edit endpoints respond in <300ms p95
at household scale (light, non-high-traffic load) — same target as the existing API

**Constraints**: Every request MUST be authorized against the caller's foyer membership
(Constitution III) via the existing `requireFoyerMember` middleware; monetary amounts MUST
be stored as integer minor units (centimes), never floating point, with EUR assumed
(Constitution I); an edit or delete MUST be rejected as a conflict if the transaction has
changed since the caller last loaded it (FR-012); new UI MUST meet WCAG 2.2 AA and never
convey verified status by color alone (Constitution IV)

**Scale/Scope**: Household scale — a handful of members per foyer, potentially hundreds of
transactions per foyer over time (SC-002 names 100 as a realistic baseline); no
pagination/sharding redesign needed at this stage, but the list endpoint supports filtering
so the UI never needs to load an unbounded result set at once

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applicability | Assessment |
|---|---|---|
| I. Financial Accuracy & Data Integrity | Directly implements this principle | Amounts are stored as integer centimes (no floats); every money-math path (amount validation, rounding) MUST ship with a test proving correctness against known inputs/outputs before merge. |
| II. Real vs. Projected Data Separation | Applies, by exclusion | This feature only creates manually-recorded (real) transactions; no projection or recurring-generation concept is introduced. The data model MUST NOT add any field that could later be confused with a system-generated projected entry — recurring/projected transactions are a separate, later feature and, per the spec's Assumptions, may need their own distinguishing field when they arrive. |
| III. Household & Member Data Model Integrity | Directly implements this principle | Every transaction is scoped to one `foyerId` and attributed to one `recordedByUserId`; every endpoint reuses the existing `requireFoyerMember` authorization middleware — no foyer-admin-only gate is needed since FR-006–FR-008 grant equal rights to all members. |
| IV. Accessibility & Inclusive Communication | Applies to all new UI | The transaction list, record/edit forms, and verified-status indicator MUST meet WCAG 2.2 AA and MUST label verified status with text/icon, never color alone (FR-009); amounts MUST use tabular figures with explicit EUR formatting. |
| V. Simplicity & Editorial Restraint | Applies to all new UI | Every new screen MUST serve "Où va mon argent ?" (docs/DESIGN.md §8.1); reuse the existing card/button/badge components and layout from the Foyer & Members feature, no new decorative pattern. |

**Result (pre-design)**: PASS — no violations.

**Post-design re-check**: data-model.md and contracts/api.yaml were reviewed against the
same table after Phase 1. No new violations: amounts are typed as integer centimes
end-to-end in both the data model and the API contract (Principle I); the data model carries
no field that implies a projected/recurring entry (Principle II); every endpoint in
contracts/api.yaml requires foyer membership via the existing middleware pattern with no new
admin-only gate (Principle III). Complexity Tracking table below is intentionally empty.

## Project Structure

### Documentation (this feature)

```text
specs/002-transaction-tracking/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md         # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma          # adds Transaction model + TransactionType/Category enums
├── src/
│   ├── modules/
│   │   ├── auth/               # existing, unchanged
│   │   ├── foyers/              # existing, unchanged
│   │   ├── members/             # existing, unchanged
│   │   ├── invitations/         # existing, unchanged
│   │   └── transactions/        # NEW: record, list/filter, edit, delete, verify
│   ├── middleware/              # existing requireAuth/requireFoyerMember, reused as-is
│   └── app.ts                   # adds transactionsRouter mount
└── tests/
    ├── contract/                # one new test file per transactions endpoint
    ├── integration/             # record→view, edit/delete conflict, verify toggle
    └── unit/                    # amount validation, category/type matching, conflict check

frontend/
├── src/
│   ├── pages/
│   │   └── TransactionsList.tsx   # NEW: record form + filterable list for a foyer
│   ├── components/
│   │   ├── TransactionRow.tsx     # NEW: one row — amount, type, category, date, verified
│   │   ├── TransactionForm.tsx    # NEW: shared record/edit form
│   │   └── VerifiedBadge.tsx      # NEW: non-color-only verified/unverified indicator
│   └── services/
│       └── transactionsApi.ts     # NEW: typed client for contracts/api.yaml endpoints
└── tests/
    └── unit/                      # component tests
```

**Structure Decision**: Extends the existing web application (separate API + frontend)
unchanged in topology: a new `transactions` module in `backend/src/modules/`, mounted
alongside the existing ones in `app.ts`, and new pages/components/service in `frontend/src/`
following the same per-module layout already established by the Foyer & Members feature.

## Complexity Tracking

> No Constitution Check violations were found; this table is intentionally empty.
