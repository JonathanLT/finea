# Phase 0 Research: Recurring Transactions

## 1. How due occurrences become real transactions without manual re-entry (FR-004)

**Decision**: On-demand ("lazy") catch-up generation, triggered at the top of the existing
transactions-list/record handlers and the new recurring-rules-list/create handlers, rather
than a background job. Before returning a foyer's data, the backend computes, for every
active recurring rule in that foyer, every occurrence between the rule's last-generated
cursor and today, and creates the missing transactions synchronously as part of the same
request.

**Rationale**: This codebase has no job scheduler, queue, or worker process today (only
Express handling synchronous HTTP requests). For a household-scale app, the only moments
that matter are when a member actually opens the app — generating at that moment fully
satisfies FR-004 ("by the time a member views the foyer's data, due occurrences already
exist") without adding new infrastructure, which Constitution V (Simplicity & Editorial
Restraint) weighs against doing before it is needed.

**Alternatives considered**:
- A `node-cron`-style background job running daily: rejected — introduces a new dependency
  and a new failure mode (what if the process was down when the job should have run?) that
  on-demand generation doesn't have, for no benefit at this scale.
- Generating only on explicit user action (a "generate now" button): rejected — this is
  exactly the manual re-entry burden the feature exists to remove (Finea.md: "sans
  ressaisie").

## 2. Preventing duplicate generation for the same occurrence (FR-004)

**Decision**: A partial-effect unique index on `Transaction (recurringRuleId, date)`, used
with Prisma's `createMany({ skipDuplicates: true })` when inserting newly-generated
transactions. A `lastGeneratedUntil` date column on `RecurringRule` is also maintained as a
fast-path cursor, updated immediately after a successful generation pass, so repeated reads
after a foyer is fully caught up do no generation work at all.

**Rationale**: PostgreSQL treats `NULL` values as distinct from one another in a unique
index, so manually-recorded transactions (`recurringRuleId = NULL`) are completely
unaffected by this constraint — it only ever applies to generated ones. This gives
correctness (no duplicate occurrence) even if two requests for the same foyer race each
other, without needing an explicit lock: the second insert attempt is silently skipped by
`skipDuplicates`, and the cursor update is harmless either way.

**Alternatives considered**:
- An advisory lock per rule during generation: rejected — meaningfully more complex for a
  race that, at household scale (one or two members, rarely acting within milliseconds of
  each other), is already fully handled by the unique index.
- Querying "does a transaction already exist for this date" per candidate occurrence before
  each insert: rejected — redundant once the unique index exists, and slower (one query per
  occurrence instead of one `createMany` call).

## 3. Computing occurrence dates for weekly/monthly/yearly frequencies, with clamping (FR-012)

**Decision**: Plain native `Date` arithmetic (UTC-based, matching how dates are already
stored and compared elsewhere in the codebase) — step by +7 days for weekly, by calendar
month for monthly (clamping to the last day of the target month when the rule's
day-of-month doesn't exist there), and by calendar year for yearly (clamping Feb 29 to
Feb 28 in non-leap years). No new dependency.

**Rationale**: The full set of rules needed is small and well-defined (three frequencies,
one clamping rule), well within native `Date` capability, and consistent with the project's
existing minimal-dependency footprint (Transaction Tracking introduced no date library
either). All dates involved are plain calendar dates with no time-of-day or timezone
component, so a heavier date library's main value propositions don't apply here.

**Alternatives considered**: `date-fns` or `dayjs`: rejected — would add a dependency for
logic that is a few dozen lines of native arithmetic, with no timezone/locale need to
justify it.

## 4. What happens to a rule's generated transactions when the rule is deleted (FR-009)

**Decision**: `RecurringRule` deletion is a true hard delete of the rule row.
`Transaction.recurringRuleId` is a nullable foreign key with `onDelete: SetNull`, so an
already-generated transaction survives its originating rule's deletion, losing only the
back-reference.

**Rationale**: Directly satisfies FR-009 ("without deleting any transaction it already
generated") and mirrors Transaction Tracking's own precedent of a true, permanent hard
delete (no soft-delete concept introduced there either). Once the rule is gone, there is
nothing for the transaction to reference back to in any case.

**Alternatives considered**: `onDelete: Restrict` (reject deletion while generated
transactions exist): rejected — would make FR-009's "permanently delete a recurring rule"
impossible for any rule that has ever generated a transaction, contradicting the
requirement outright.

## 5. Conflict handling for concurrent rule edits/deactivation/reactivation/deletion (FR-013)

**Decision**: Reuse Transaction Tracking's exact `version`-column + conditional
`updateMany`/`deleteMany` pattern: every mutation requires the caller's last-known
`version`; a conditional update/delete matching `{id, foyerId, version}` that affects zero
rows means the rule changed since the caller last loaded it, and the request is rejected
with 409.

**Rationale**: The clarification session explicitly chose this to match the already-shipped
and already-tested Transaction behavior, for consistency across the app.

**Alternatives considered**: None — directly settled by the spec's Clarifications section.
