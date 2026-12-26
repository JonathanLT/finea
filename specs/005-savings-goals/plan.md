# Implementation Plan: Savings Goals

**Branch**: `005-savings-goals` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-savings-goals/spec.md`

## Summary

A foyer can create one or more shared savings goals (name, target amount, optional target
date) and record contributions/withdrawals against them. Each goal's saved amount, progress,
achieved, and overdue state are computed on read from its own append-only entry history —
nothing is cached. Recording a contribution or withdrawal also changes the foyer's existing
"current balance" (and a past month's real end-of-month balance) exactly once, in the
existing Dashboard computation, since money held in a goal is no longer available for general
spending (FR-004) — but it never appears in the Transactions list or the monthly recorded
income/expense totals (FR-016). This is the first feature since Foyer & Members to add new
persisted tables; everything else reuses existing middleware, error handling, and the
project's established optimistic-concurrency pattern.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 (backend), TypeScript 5.x (frontend) —
same as the existing codebase, no change.

**Primary Dependencies**: Backend: Express 4, zod, Prisma 5 (existing). Frontend: React 19,
Vite, Tailwind CSS, React Router (existing). No new dependency is introduced by this feature.

**Storage**: PostgreSQL via the existing Prisma schema — **one new migration**, adding two
tables: `savings_goals` and `goal_entries` (data-model.md). No existing table's columns
change.

**Testing**: Vitest + Supertest (backend contract/integration/unit tests), matching every
prior feature.

**Target Platform**: Web (existing Express API + React SPA), same as every prior feature.

**Project Type**: Web application (existing `backend/` + `frontend/` structure).

**Performance Goals**: Standard interactive web-app expectations; listing a foyer's goals is
one query per goal's entry sum at household scale, no different in cost from the existing
transactions list endpoint.

**Constraints**: Every contribution/withdrawal MUST be version-gated against its goal
(FR-014) and MUST never be presented as a projection (FR-015); the foyer's current balance
MUST reflect money held in goals everywhere it's shown (FR-004), without ever mixing a goal
entry into the Transactions list or monthly recorded totals (FR-016) — see the Constitution
Check below.

**Scale/Scope**: Household-scale data (one foyer's own goals and entries), same as every
existing feature; no pagination or caching layer is warranted at this scale.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment |
|---|---|
| I. Financial Accuracy & Data Integrity | **Directly implements.** A goal's saved amount, progress, achieved, and overdue state are deterministic sums/comparisons over its own entries (data-model.md), covered by automated tests proving correctness against known inputs. The Dashboard's current-balance figure is extended in exactly one place (research.md #4) rather than duplicated, so there is only ever one answer to "what can this household spend" — never two balances that could silently disagree. |
| II. Real vs. Projected Data Separation | **Directly implements.** FR-015/FR-016 require every `GoalEntry` to be real, never a projection, and to stay out of the Transactions list and monthly recorded totals so it can never be mistaken for ordinary income/expense activity. |
| III. Household & Member Data Model Integrity | **Reuses existing precedent.** Every `SavingsGoal`/`GoalEntry` carries `foyerId` and is gated by the existing `requireFoyerMember` middleware (FR-013), exactly like Transactions and Recurring Rules. |
| IV. Accessibility & Inclusive Communication | **Addressed in design.** Achieved and overdue states carry a text label, never color alone (FR-009/FR-010), mirroring the existing `VerifiedBadge` pattern; amounts use the existing `formatCents` tabular-figure formatting. |
| V. Simplicity & Editorial Restraint | **Directly implements.** A goal's saved amount is derived, never cached (research.md #2); a `GoalEntry` is immutable rather than introducing an edit/undo system (research.md #6); contributions/withdrawals reuse the exact existing `updateMany({ where: { version }, data: { version: { increment: 1 } } })` optimistic-concurrency pattern already used by Recurring Transactions, rather than inventing a new one (research.md #5). The only cross-module change is one small, additive subtraction inside the Dashboard's existing computation — no rewrite of it. |

**Initial gate result**: PASS. No violations; Complexity Tracking is empty. This feature does
introduce a new migration (unlike Dashboard & Balance Projection), but that is the minimal
schema a genuinely new entity requires, not a Principle V violation — see research.md #1.

**Post-design re-check** (after Phase 1 artifacts below): Still PASS — data-model.md's two new
tables carry only the fields FR-001–FR-016 require, contracts/api.yaml exposes exactly the
five operations the three user stories need, and quickstart.md's scenarios each map directly
to a Core Principle (I, II, or III). No new Complexity Tracking entry is needed.

## Project Structure

### Documentation (this feature)

```text
specs/005-savings-goals/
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
├── prisma/
│   └── schema.prisma               # MODIFIED — adds SavingsGoal, GoalEntry, GoalEntryType
├── src/
│   ├── modules/
│   │   ├── transactions/           # existing — untouched
│   │   ├── recurring-rules/        # existing — untouched
│   │   ├── dashboard/               # existing — MODIFIED
│   │   │   └── dashboard.service.ts    # computeMonthlyOverview subtracts net goal holdings
│   │   │                               # from currentBalanceCents and a past month's
│   │   │                               # endOfMonthBalanceCents (research.md #4)
│   │   └── savings-goals/           # NEW
│   │       ├── savings-goals.service.ts   # create/list/edit/delete goal, record entry
│   │       └── savings-goals.routes.ts    # the 5 endpoints in contracts/api.yaml
│   └── app.ts                       # MODIFIED — mounts savingsGoalsRouter (one new line)
└── tests/
    ├── contract/savings-goals.*.test.ts        # NEW
    ├── integration/*savings-goal*.test.ts       # NEW
    ├── integration/dashboard-*.test.ts          # NEW case(s) added for goal-holdings subtraction
    └── unit/goal-summary.test.ts                 # NEW — savedAmountCents/progress/achieved/overdue math

frontend/
├── src/
│   ├── pages/
│   │   └── SavingsGoalsList.tsx     # NEW — goal list, create/edit/delete, record entry
│   ├── services/
│   │   └── savingsGoalsApi.ts       # NEW
│   ├── App.tsx                      # MODIFIED — new route
│   ├── pages/Dashboard.tsx          # MODIFIED — new nav link only (figure itself needs no change)
│   ├── pages/TransactionsList.tsx   # MODIFIED — new nav link only
│   └── pages/RecurringRulesList.tsx # MODIFIED — new nav link only
└── tests/                            # none — matches existing precedent (no frontend test files yet)
```

**Structure Decision**: Existing web-app layout (`backend/`, `frontend/`) is unchanged. This
feature adds one new backend module (`savings-goals`) with its own two new tables, makes one
small, additive change to the existing `dashboard` module's balance computation, and adds one
new frontend page plus a nav link on each existing page — mirroring exactly how Dashboard &
Balance Projection (004) added its own nav links across the existing pages.

## Complexity Tracking

*No Constitution Check violations were found; this section is intentionally empty.*
