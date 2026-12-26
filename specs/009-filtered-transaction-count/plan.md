# Implementation Plan: Filtered Row Count on Transaction Lists

**Branch**: `009-filtered-transaction-count` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-filtered-transaction-count/spec.md`

## Summary

One new backend endpoint, `GET /foyers/{foyerId}/transactions/count`, returns an exact count
of transactions matching the same filters (`type`, `category`, `dateFrom`/`dateTo`, `q`) the
existing paginated list endpoint already accepts, backed by a `where`-clause helper extracted
out of `listTransactions` so the two can never disagree about which rows match (research.md
#1, #2). The existing shared `TransactionsList.tsx` page — already serving the "Transactions",
"Dépenses", and "Revenus" views through its `only` prop — fetches this count from the same
filter-change effect that already re-fetches its first page, and displays it as a small
secondary text line. The count updates whenever a filter changes or the viewing member
records/edits/deletes a transaction (reusing the existing `reload()` path); changes made by
other foyer members surface on this member's next load or filter change, not live
(Clarification Q2) — consistent with the rest of the app having no real-time sync.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 (backend), TypeScript 5.x / React 19
(frontend) — existing, no change.

**Primary Dependencies**: Backend: Express 4, zod, Prisma 5 (existing). Frontend: React 19,
Vite, Tailwind CSS, React Router (existing). No new dependency is introduced by this feature.

**Storage**: PostgreSQL via the existing Prisma schema — **no migration**. The count query
reuses `Transaction`'s existing `@@index([foyerId, date])` as-is (data-model.md); no new
column or index.

**Testing**: Vitest + Supertest (backend contract/integration tests), Vitest + Testing Library
(frontend), matching every prior feature.

**Target Platform**: Web (existing Express API + React SPA), same as every prior feature.

**Project Type**: Web application (existing `backend/` + `frontend/` structure).

**Performance Goals**: The count query MUST have the same latency class as the existing
filtered list query it mirrors — both run over the same `foyerId`-scoped, index-backed `where`
clause (Clarification Q1: the count stays exact, never approximated or capped, however large a
foyer's transaction history grows).

**Constraints**: MUST NOT reintroduce a `COUNT` into the paginated list fetch itself — that was
deliberately avoided (existing code comment in `TransactionsList.tsx`: "no `total` count
query") to keep infinite-scroll pages cheap on a history that only grows; the count is a
separate, additive query and endpoint. MUST stay foyer-scoped (Constitution Principle III),
reusing `requireFoyerMember`. MUST reflect only the viewing member's own mutations instantly
(Clarification Q2) — another foyer member's changes surface on this member's next load or
filter change, not live.

**Scale/Scope**: A foyer's history only grows over time (recurring rules keep adding
occurrences, per existing code comment); demo data is roughly one year (~360 rows) per foyer.
Design must hold correctness and reasonable latency into a multi-year, multi-thousand-row
history — the same order of magnitude the existing paginated/infinite-scroll list was already
built for.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment |
|---|---|
| I. Financial Accuracy & Data Integrity | **Not implicated.** A row count is not a monetary calculation — no balance, projection, or recurring-transaction math is read or changed. |
| II. Real vs. Projected Data Separation | **Not implicated.** The count only ever covers actual recorded `Transaction` rows, the same set the existing list already shows; no projected/future data is involved. |
| III. Household & Member Data Model Integrity | **Directly implements.** The new count endpoint reuses `requireFoyerMember` and the same `foyerId`-scoped `where` clause as the existing list endpoint, via one shared filter-building helper (research.md #2) — it cannot leak another foyer's counts, and the two endpoints can never silently disagree about scope. |
| IV. Accessibility & Inclusive Communication | **Addressed in design.** The count is plain text (a number plus a unit word, e.g. "12 transactions"), never conveyed by color or icon alone, reusing the page's existing secondary-text style (`text-slate-blue`, already used for its subtitle and loading/empty states) — no new visual language. |
| V. Simplicity & Editorial Restraint | **Directly implements.** Answers "Où va mon argent ?" by letting a member gauge the size of what they're filtering, with no decorative treatment — one small text line, reusing the existing filter-change effect and `reload()` path instead of introducing a second notion of "current filters" or a new sync mechanism (research.md #3, #4). |

**Initial gate result**: PASS. No violations; Complexity Tracking is empty.

**Post-design re-check** (after Phase 1 artifacts below): Still PASS — data-model.md adds no
new entity, column, or index (the count is a derived, non-persisted read), contracts/api.yaml
adds exactly the one endpoint FR-001–FR-007 need, and quickstart.md's scenarios each map to a
clarified FR or to Principle III's scoping requirement. No new Complexity Tracking entry
needed.

## Project Structure

### Documentation (this feature)

```text
specs/009-filtered-transaction-count/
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
├── src/
│   └── modules/
│       └── transactions/
│           ├── transactions.service.ts   # MODIFIED — extract buildTransactionWhere(foyerId,
│           │                             #   filters) out of listTransactions (research.md #2);
│           │                             #   add countTransactions using the same helper
│           └── transactions.routes.ts    # MODIFIED — new GET /:foyerId/transactions/count route
└── tests/
    ├── contract/transactions.count.test.ts            # NEW
    └── integration/filter-transactions-count.test.ts  # NEW — filters (type/category/date/q)
                                                         #   and foyer scoping (Principle III)

frontend/
├── src/
│   ├── services/
│   │   └── transactionsApi.ts   # MODIFIED — count() call, reusing TransactionFilters minus
│   │                             #   limit/offset
│   └── pages/
│       └── TransactionsList.tsx # MODIFIED — fetch + display the count from the existing
│                                 #   filter-change effect and reload() path (research.md #3, #4)
└── tests/
    └── unit/TransactionsList.test.tsx  # NEW — count display, update on filter change and on
                                         #   the viewing member's own mutation
```

**Structure Decision**: Existing web-app layout (`backend/`, `frontend/`) is unchanged. No new
module, page, or route beyond one new endpoint hung off the existing `transactions` module; the
existing shared `TransactionsList` component (already serving "Transactions", "Dépenses", and
"Revenus" through its `only` prop) gains the count once, with no per-page duplication.

## Complexity Tracking

*No Constitution Check violations were found; this section is intentionally empty.*
