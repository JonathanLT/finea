# Research: Savings Goals

## 1. New persisted entities are needed (unlike Dashboard & Balance Projection)

**Decision**: Add two new Prisma models, `SavingsGoal` and `GoalEntry`.

**Rationale**: A goal's name, target amount, target date, and the history of money moved
into/out of it are genuinely new domain data with their own lifecycle (created → contributed
to → achieved/overdue → edited/deleted) — nothing existing in the schema can represent this
without overloading it.

**Alternatives considered**: Modeling a contribution as a special `Transaction` category (e.g.
a `savings` category) was rejected: the clarified FR-016 requires goal entries to never appear
in the Transactions list or the monthly recorded income/expense totals, which a shared table
with existing filters would make fragile to keep correct. Modeling a goal as a kind of
`RecurringRule` was rejected: a goal isn't a recurring schedule, and reusing a model shaped for
date-math cursors would need to carry mostly-unused fields and would entangle this feature's
list/achieved/overdue logic with Recurring Transactions' generation logic for no benefit.

## 2. A goal's saved amount is derived, never stored

**Decision**: `SavingsGoal` does not store a running `savedAmountCents` column. It is computed
on read by summing its `GoalEntry` rows (contributions positive, withdrawals negative).

**Rationale**: Matches the project's existing precedent — Dashboard & Balance Projection
computes every figure fresh at request time rather than caching a running total, and
Recurring Transactions stores only a date cursor (`lastGeneratedUntil`), never a running sum.
A derived sum is simpler and cannot drift out of sync with its own ledger.

**Alternatives considered**: A stored, incrementally-updated `savedAmountCents` column was
rejected — it would need to be kept in lockstep with every insert under concurrent writes,
duplicating bookkeeping that a plain `SUM` query already gives for free at household scale.

## 3. `GoalEntry` denormalizes `foyerId`

**Decision**: `GoalEntry` carries its own `foyerId`, not just a `goalId` relation.

**Rationale**: Mirrors `Transaction`'s existing choice to store `foyerId` directly rather than
requiring a join through another table, keeping the foyer-wide "money held in goals" sum (used
by Decision 4) a single-table scan, consistent with how `Transaction` itself is summed in
`dashboard.service.ts`.

## 4. The foyer's existing current-balance computation is extended, not duplicated

**Decision**: `dashboard.service.ts`'s `computeMonthlyOverview` is the single place money held
in goals is subtracted. Specifically:
- `currentBalanceCents` (today's balance) additionally subtracts the net amount held across
  all the foyer's goals as of today (total contributions minus total withdrawals, date `<=`
  today).
- A **past** month's `endOfMonthBalanceCents` (its own independent sum, not derived from
  `currentBalanceCents`) additionally subtracts the net amount held in goals as of that
  month's end, for the same reason — it is already an independent historical sum over
  `Transaction`, and leaving it unadjusted would make a past month's "real" balance silently
  wrong once any goal predates it.
- A **current/future** month's projected `endOfMonthBalanceCents` needs no separate change: it
  already derives as `currentBalanceCents + projectedCents`, so it inherits the reduction for
  free.

**Rationale**: FR-004 and SC-003 require "the foyer's current balance" to reflect money held
in goals everywhere it's shown; `currentBalanceCents` is the only such figure in the codebase
(confirmed by grepping for every existing balance computation/display). Subtracting it in one
place keeps the balance honest (Constitution Principle I) without a second, divergent
implementation of the same idea.

**Alternatives considered**: Only patching today's `currentBalanceCents` and leaving past-month
figures untouched was rejected for the historical-inconsistency reason above. Giving Savings
Goals its own, separate "net worth" endpoint instead of touching the existing dashboard
function was rejected: it would produce two different numbers answering the same question
("what can this household actually spend?"), which Principle I treats as a correctness
regression, not a style choice.

## 5. Contributions and withdrawals reuse the existing optimistic-concurrency pattern

**Decision**: Recording a contribution or withdrawal runs, in a single Prisma transaction: (a)
an `updateMany` on `SavingsGoal` with `where: { id, foyerId, version: expectedVersion }` and
`data: { version: { increment: 1 } }`, exactly like `editRecurringRule`/`setActive`/
`deleteRecurringRule` already do; if its `count` is 0, reject with the same 409 "changed since
you last loaded it" error; (b) if that succeeds, insert the new `GoalEntry` row.

**Rationale**: FR-014 requires contributions and withdrawals — not only edits — to be
version-gated. Since the goal's saved amount is derived rather than stored (Decision 2), there
is no natural column on `SavingsGoal` for a write to race on; bumping its `version` on every
entry gives the same stale-write protection the rest of the codebase already relies on,
without inventing a new concurrency mechanism.

## 6. A recorded `GoalEntry` is immutable

**Decision**: There is no edit or delete endpoint for an individual `GoalEntry`. A mistaken
contribution is corrected by recording an opposite-direction entry (a withdrawal), not by
editing history.

**Rationale**: Keeps the ledger append-only and fully auditable (Constitution Principle I:
"deterministic, auditable"), the same way a bank statement is never rewritten after the fact.
The spec's own edge case ("a contribution was recorded by mistake") is already satisfied by
User Story 3's withdrawal flow, so no separate correction mechanism is needed.

## 7. API shape

**Decision**: One new resource, `savings-goals`, with a nested `entries` sub-resource,
mirroring the existing per-module router pattern (`transactions`, `recurring-rules`):
- `POST /foyers/{foyerId}/savings-goals` — create
- `GET /foyers/{foyerId}/savings-goals` — list, each with its derived saved amount/progress/
  achieved/overdue
- `PATCH /foyers/{foyerId}/savings-goals/{goalId}` — edit name/target amount/target date
- `DELETE /foyers/{foyerId}/savings-goals/{goalId}` — delete (cascades its entries)
- `POST /foyers/{foyerId}/savings-goals/{goalId}/entries` — record a contribution or
  withdrawal

**Rationale**: Matches the resource-per-module, nested-sub-resource shape already established,
so no new routing convention is introduced.
