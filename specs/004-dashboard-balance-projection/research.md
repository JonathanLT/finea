# Research: Dashboard & Balance Projection

All five decisions below resolve by reusing something Transaction Tracking (002) or Recurring
Transactions (003) already built. No new technology, library, or pattern is introduced.

## 1. One endpoint, parameterized by month, instead of three per-user-story endpoints

- **Decision**: A single `GET /api/foyers/{foyerId}/dashboard?month=YYYY-MM` returns everything
  US1–US3 need: the headline figures, the upcoming list, and whichever month was requested
  (default: the current one).
- **Rationale**: US1–US3 are three views of the *same* monthly overview, not three independent
  resources — User Story 2's upcoming list is a field inside User Story 1's overview, and User
  Story 3 is just the same overview for a different month. Three separate endpoints would force
  the frontend to coordinate three requests for what is conceptually one screen.
- **Alternatives considered**: Separate `/dashboard/overview`, `/dashboard/upcoming`,
  `/dashboard/history` endpoints — rejected: no independent caching or access-control need
  separates them (Constitution Principle V).

## 2. Reuse `generateDueTransactionsForFoyer` for FR-013's catch-up generation

- **Decision**: `dashboard.service.ts` imports and calls the existing, already-exported
  `generateDueTransactionsForFoyer(foyerId, today)` from
  `backend/src/modules/recurring-rules/generation.service.ts` — the exact function the
  Transactions and Recurring Rules endpoints already call at the top of their own handlers.
- **Rationale**: FR-013 was clarified to need the same behavior those two modules already have;
  writing a second copy of that logic would duplicate idempotency-sensitive code and risk the
  two copies drifting apart.
- **Alternatives considered**: A dashboard-specific generation path — rejected, pure duplication
  with no behavioral difference intended.

## 3. Reuse `stepOccurrence`/`collectDueOccurrences` for the projection

- **Decision**: The projected end-of-month balance and the upcoming-occurrences list are both
  computed by calling the existing, already-exported `stepOccurrence` and
  `collectDueOccurrences` from `occurrence-dates.ts`, with the viewed month's last day as the
  upper bound instead of `today`.
- **Rationale**: These functions already implement the day-of-month clamping rule (FR-012 of
  003) correctly and are already unit-tested; the projection math is exactly "the same
  occurrence-stepping logic, with a different cutoff date."
- **Alternatives considered**: A new date-math helper scoped to this feature — rejected, it
  would be a near-duplicate of `occurrence-dates.ts`.

## 4. No new persisted entity, no caching layer

- **Decision**: `MonthlyOverview` and `ProjectedOccurrence` (spec's Key Entities) are plain
  computed objects, assembled in `dashboard.service.ts` from live `prisma.transaction` and
  `prisma.recurringRule` queries on every request. Nothing is cached or materialized.
- **Rationale**: Household-scale data (one foyer's own rows) makes this computation trivially
  cheap — the same order of magnitude as the existing transactions list query. A cache would add
  invalidation complexity for no measurable benefit (Constitution Principle V).
- **Alternatives considered**: A materialized monthly-summary table refreshed on write —
  rejected as premature optimization with no evidence of a performance problem.

## 5. Month selection: a single `month=YYYY-MM` query parameter

- **Decision**: One optional query parameter, `month`, in `YYYY-MM` form; omitted means the
  current month. No upper/lower bound is enforced (spec Assumptions: navigation is unbounded).
- **Rationale**: Matches the existing codebase's convention of plain query parameters (no
  separate date-range or pagination scheme exists anywhere else in the project); a single
  `YYYY-MM` is enough to resolve first/last day of the viewed month server-side.
- **Alternatives considered**: Separate `year` + `month` integers — rejected as marginally more
  code for the same information; a `from`/`to` date-range pair — rejected, this feature only
  ever needs one calendar month at a time.
