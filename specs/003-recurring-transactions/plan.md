# Implementation Plan: Recurring Transactions

**Branch**: `003-recurring-transactions` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-recurring-transactions/spec.md`

## Summary

Let any member of a foyer define a recurring rule (type, category, amount, frequency, start
date) that automatically generates real transactions on schedule, with no manual re-entry;
let any member view the foyer's recurring rules and their next occurrence; let any member
edit a rule without touching transactions it already generated; and let any member
deactivate, reactivate, or permanently delete a rule (rejecting a stale edit/deactivate/
reactivate/delete as a conflict, matching Transaction Tracking's existing behavior). Built
as a new module in the existing Express/TypeScript API and React/Vite frontend, reusing the
`TransactionType`/`TransactionCategory` enums and the conditional-update conflict pattern
introduced by Transaction Tracking, with no new runtime dependency.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 LTS (backend); TypeScript 5.x with React
19 (frontend) — same as the existing codebase

**Primary Dependencies**: Express 4 + zod (validation) + Prisma 5 (ORM/migrations) on the
backend, reusing the existing `requireAuth`/`requireFoyerMember` middleware and the
`TransactionType`/`TransactionCategory` enums from Transaction Tracking; React 19 + Vite +
React Router + Tailwind CSS on the frontend, reusing existing layout, `AppHeader`, docs/DESIGN.md
design tokens, and the `CATEGORIES_BY_TYPE`/`CATEGORY_LABELS` maps from `transactionsApi.ts`
— no new dependency is introduced by this feature

**Storage**: PostgreSQL (existing database); a new `recurring_rules` table referencing the
existing `foyers` and `users` tables, plus a new nullable `recurringRuleId` column on the
existing `transactions` table

**Testing**: Vitest + Supertest for backend contract/integration/unit tests — same tooling
as the existing suite

**Target Platform**: Web (responsive desktop/tablet/mobile browser, per docs/DESIGN.md §11); no
native mobile app in this feature

**Project Type**: Web application (existing separate backend API + frontend SPA)

**Performance Goals**: Recurring-rule and transaction list endpoints respond in <300ms p95
at household scale (light, non-high-traffic load) — same target as the existing API; the
on-view catch-up generation (below) operates on at most a handful of rules per foyer and a
bounded number of missed occurrences, so it stays well within that budget

**Constraints**: Every request MUST be authorized against the caller's foyer membership
(Constitution III); monetary amounts MUST be stored as integer minor units (centimes),
never floating point (Constitution I); an edit, deactivation, reactivation, or delete MUST
be rejected as a conflict if the rule changed since the caller last loaded it (FR-013); a
generated transaction MUST NOT be created more than once for the same occurrence (FR-004);
no transaction MUST ever be generated for a date after today (FR-005, Constitution II); new
UI MUST meet WCAG 2.2 AA (Constitution IV)

**Scale/Scope**: Household scale — a handful of recurring rules per foyer, each generating
at most one transaction per elapsed period; no background job infrastructure exists in this
codebase and none is introduced (see research.md)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applicability | Assessment |
|---|---|---|
| I. Financial Accuracy & Data Integrity | Directly implements this principle | Amounts are stored as integer centimes (no floats), reusing Transaction Tracking's representation; the occurrence-date stepping logic (weekly/monthly/yearly, with end-of-month clamping per FR-012) and the generation idempotency guarantee (FR-004) MUST each ship with a test proving correctness against known inputs/outputs before merge. |
| II. Real vs. Projected Data Separation | Directly implements this principle | The system never generates a transaction for a date after today (FR-005): every generated transaction is a real, recorded fact at the moment it is created, never a projection. A rule's not-yet-due occurrences are not materialized as data at all — there is nothing stored that could be confused with a projected entry. Showing upcoming occurrences as a projection/timeline is explicitly out of scope (deferred to the Dashboard & Balance Projection feature). |
| III. Household & Member Data Model Integrity | Directly implements this principle | Every recurring rule is scoped to one `foyerId` and attributed to one `createdByUserId`; every endpoint reuses the existing `requireFoyerMember` authorization middleware — no foyer-admin-only gate, consistent with the spec's equal-member-rights assumption. |
| IV. Accessibility & Inclusive Communication | Applies to all new UI | The recurring-rules list and form MUST meet WCAG 2.2 AA; an active/deactivated rule's status MUST be labeled with text, never color alone, matching the existing `VerifiedBadge` convention; amounts MUST use tabular figures with explicit EUR formatting via the existing `formatCents` helper. |
| V. Simplicity & Editorial Restraint | Applies to all new UI and to the generation design | Every new screen serves "Où va mon argent ?" (docs/DESIGN.md §8.1); reuse existing card/button/form components. Generation is implemented as on-demand catch-up triggered by existing read endpoints rather than a new background-job subsystem, avoiding infrastructure the product does not yet need (research.md). |

**Result (pre-design)**: PASS — no violations.

**Post-design re-check**: data-model.md and contracts/api.yaml were reviewed against the
same table after Phase 1. No new violations: amounts stay integer centimes end-to-end
(Principle I); the data model stores no field for a not-yet-due occurrence, and generation
is hard-capped at today's date in both the data model and the API contract (Principle II);
every endpoint in contracts/api.yaml requires foyer membership via the existing middleware
pattern with no new admin-only gate (Principle III). Complexity Tracking table below is
intentionally empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-recurring-transactions/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma          # adds RecurringRule model + RecurringFrequency enum;
│                               # adds nullable Transaction.recurringRuleId
├── src/
│   ├── modules/
│   │   ├── auth/               # existing, unchanged
│   │   ├── foyers/              # existing, unchanged
│   │   ├── members/             # existing, unchanged
│   │   ├── invitations/         # existing, unchanged
│   │   ├── transactions/        # existing; list/record handlers call the new
│   │   │                        # generation service before reading, so viewing
│   │   │                        # transactions also catches up due occurrences
│   │   └── recurring-rules/     # NEW: create, list, edit, deactivate/reactivate,
│   │                            # delete, and the occurrence-generation service
│   ├── middleware/              # existing requireAuth/requireFoyerMember, reused as-is
│   └── app.ts                   # adds recurringRulesRouter mount
└── tests/
    ├── contract/                # one new test file per recurring-rules endpoint
    ├── integration/             # create→catch-up generation, edit/deactivate/delete
    │                            # conflict, end-of-month clamping, foyer scoping
    └── unit/                    # occurrence date-stepping (weekly/monthly/yearly +
                                  # clamping), idempotent generation

frontend/
├── src/
│   ├── pages/
│   │   └── RecurringRulesList.tsx   # NEW: create form + list for a foyer
│   ├── components/
│   │   ├── RecurringRuleRow.tsx     # NEW: one row — amount, type, category, frequency,
│   │   │                            # next occurrence, active/deactivated status
│   │   └── RecurringRuleForm.tsx    # NEW: shared create/edit form
│   └── services/
│       └── recurringRulesApi.ts     # NEW: typed client for contracts/api.yaml endpoints,
│                                     # reusing CATEGORIES_BY_TYPE/CATEGORY_LABELS from
│                                     # transactionsApi.ts
└── tests/
    └── unit/                        # component tests
```

**Structure Decision**: Extends the existing web application (separate API + frontend)
unchanged in topology: a new `recurring-rules` module in `backend/src/modules/`, mounted
alongside the existing ones in `app.ts`, with a small, explicit touch-point in the existing
`transactions` module (its list/record handlers invoke the new generation service first);
new pages/components/service in `frontend/src/` following the same per-module layout
already established by Transaction Tracking.

## Complexity Tracking

> No Constitution Check violations were found; this table is intentionally empty.
