# Implementation Plan: Dashboard & Balance Projection

**Branch**: `004-dashboard-balance-projection` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-dashboard-balance-projection/spec.md`

## Summary

A single dashboard view, per foyer and per viewed calendar month (defaulting to the current
one), showing: the foyer's current balance, that month's recorded income and expenses, an
end-of-month balance (real for a past month, projected for the current or a future month), and
— for the current/a future month — a list of still-upcoming recurring occurrences. Everything
is computed on demand from the existing `Transaction` and `RecurringRule` tables; no new data is
persisted and no new schema is introduced. Opening the dashboard also triggers the same
today's-catch-up recurring-rule generation already used by Transactions and Recurring Rules
(FR-013), reusing that exact existing function rather than a new one.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 (backend), TypeScript 5.x (frontend) — same
as the existing codebase, no change.

**Primary Dependencies**: Backend: Express 4, zod, Prisma 5 (existing). Frontend: React 19,
Vite, Tailwind CSS (existing). No new dependency is introduced by this feature.

**Storage**: PostgreSQL via the existing Prisma schema — **no new table, column, or migration**.
This feature reads the existing `transactions` and `recurring_rules` tables only; every figure
it shows is computed at request time, never persisted.

**Testing**: Vitest + Supertest (backend contract/integration/unit tests), Vitest + Testing
Library (frontend), matching Transaction Tracking and Recurring Transactions.

**Target Platform**: Web (existing Express API + React SPA), same as every prior feature.

**Project Type**: Web application (existing `backend/` + `frontend/` structure).

**Performance Goals**: Standard interactive web-app expectations; computing a month's overview
is a handful of indexed queries over one foyer's own rows plus the existing
`generateDueTransactionsForFoyer` call — no different in cost from the existing transactions
list endpoint.

**Constraints**: Must never persist a transaction dated after today, and must never present a
projected figure as a confirmed fact (Constitution Principle II) — see FR-005/FR-013 and the
Constitution Check below.

**Scale/Scope**: Household-scale data (one foyer's own transactions and recurring rules), same
as every existing feature; no pagination or caching layer is warranted at this scale.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment |
|---|---|
| I. Financial Accuracy & Data Integrity | **Directly implements.** The balance, the per-month recorded totals, and the projected end-of-month balance are this feature's entire reason to exist. All three are deterministic sums over existing `amountCents` values (no new rounding/currency handling introduced) and will be covered by automated tests proving correctness against known inputs, per data-model.md's Computation Algorithm. |
| II. Real vs. Projected Data Separation | **Directly implements.** This is the second core principle this feature exists to serve: FR-004/FR-005/FR-009/FR-010 draw an explicit, tested line between a month's recorded figures (and a past month's real end-of-month balance) and the current/future month's projected figures and upcoming occurrences — none of which are ever persisted as transactions. |
| III. Household & Member Data Model Integrity | **Reuses existing precedent.** The dashboard endpoint is gated by the same `requireFoyerMember` middleware already used by Transactions and Recurring Rules (FR-007); every query is scoped to the viewed foyer's own rows. |
| IV. Accessibility & Inclusive Communication | **Addressed in design.** Every projected figure/occurrence carries a text label (e.g., "Projeté"), never color alone, mirroring the existing `VerifiedBadge` pattern; amounts use the existing `formatCents` tabular-figure formatting. |
| V. Simplicity & Editorial Restraint | **Directly implements.** No new Prisma model, no new background job, no new date-math or generation logic — this feature is a thin read-only composition over two functions Recurring Transactions already built (`generateDueTransactionsForFoyer`, `stepOccurrence`/`collectDueOccurrences`) and the existing `Transaction` table. docs/DESIGN.md §8.3's richer visualizations and secondary dashboard elements are explicitly deferred (spec Assumptions), keeping this feature to the three guiding UX questions only. |

**Initial gate result**: PASS. No violations; Complexity Tracking is empty.

**Post-design re-check** (after Phase 1 artifacts below): Still PASS — data-model.md introduces
no persisted entity, contracts/api.yaml exposes exactly one read-only endpoint, and
quickstart.md's scenarios each map directly to a Core Principle (I, II, or III). No new
Complexity Tracking entry is needed.

## Project Structure

### Documentation (this feature)

```text
specs/004-dashboard-balance-projection/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md         # Phase 1 output (/speckit-plan command)
├── quickstart.md         # Phase 1 output (/speckit-plan command)
├── contracts/            # Phase 1 output (/speckit-plan command)
└── tasks.md              # Phase 2 output (/speckit-tasks command — NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── modules/
│   │   ├── transactions/          # existing (Transaction Tracking)
│   │   ├── recurring-rules/       # existing (Recurring Transactions) — generation.service.ts
│   │   │                          # and occurrence-dates.ts are reused as-is, untouched
│   │   └── dashboard/             # NEW
│   │       ├── dashboard.service.ts   # computeMonthlyOverview(foyerId, month)
│   │       └── dashboard.routes.ts    # GET /api/foyers/{foyerId}/dashboard
│   └── app.ts                     # mounts dashboardRouter (one new line, same pattern as the others)
└── tests/
    ├── contract/dashboard.*.test.ts        # NEW
    ├── integration/*dashboard*.test.ts      # NEW
    └── unit/monthly-overview.test.ts        # NEW

frontend/
├── src/
│   ├── pages/
│   │   └── Dashboard.tsx          # NEW — overview, upcoming list, month navigator
│   ├── components/
│   │   └── MonthNavigator.tsx     # NEW — prev/current/next month controls
│   └── services/
│       └── dashboardApi.ts        # NEW
└── tests/                         # component tests for Dashboard.tsx, MonthNavigator.tsx
```

**Structure Decision**: Existing web-app layout (`backend/`, `frontend/`) is unchanged. This
feature adds one new backend module (`dashboard`) that reads — but never modifies — the
`transactions` and `recurring_rules` tables managed by the existing `transactions` and
`recurring-rules` modules, and two new frontend files plus one small reusable month-navigation
component. No existing module's routes or service functions are changed; only
`generateDueTransactionsForFoyer` (already exported) and `stepOccurrence`/`collectDueOccurrences`
(already exported) are imported and reused.

## Complexity Tracking

*No Constitution Check violations were found; this section is intentionally empty.*
