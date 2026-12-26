# Research: Épargne illimitée et virements automatiques dépense → épargne

## 1. "Illimité" (FR-001/FR-002) is already true today — no code change

**Decision**: Ship FR-001/FR-002 as a regression test only, with no production-code change.

**Rationale**: Reading the existing code confirms both are already satisfied:
- `SavingsGoal.targetAmountCents` validation (`goalFieldsSchema`) reuses `amountCentsSchema`
  from the transactions module — the same ceiling every `Transaction.amountCents` already has
  (Postgres `Int`, max 2,147,483,647 cents ≈ 21 474 836,47 €). There is no additional,
  product-chosen cap anywhere in `savings-goals.validation.ts` or `.service.ts`. That ceiling
  is exactly the "limites numériques inévitables du système, largement supérieures à une
  épargne réaliste de foyer" the spec's own FR-001 wording allows.
- `recordEntry` (`savings-goals.service.ts`) never checks `achieved` before accepting a
  `contribution`; only a `withdrawal` is checked against the current saved amount. Continuing
  to contribute past the target already works.

**Alternatives considered**: Moving `amountCents` columns to a wider type (`BigInt`) was
considered and rejected — it would touch `Transaction`, `RecurringRule`, `SavingsGoal`, and
`GoalEntry` simultaneously for a ceiling the spec itself says is acceptable to leave in place,
and no user-reachable flow in this feature needs more than it already allows.

## 2. Default savings goal is a single nullable pointer on `Foyer`

**Decision**: Add `Foyer.defaultSavingsGoalId` — nullable, `@unique`, FK → `SavingsGoal`,
`onDelete: Restrict`.

**Rationale**: FR-004 requires "one objectif at a time" as the default. A single nullable
foreign key enforces that for free — there is no separate uniqueness rule to maintain. The
`Restrict` delete rule backs FR-013 (can't delete the current default) at the database level as
a safety net; the app layer still does a friendly pre-check (existing `HttpError` style) rather
than surfacing a raw FK-violation error to the client.

**Alternatives considered**: A boolean `isDefault` column on `SavingsGoal` with a partial
unique index (`WHERE isDefault`) was rejected — Prisma's schema language has no partial-index
syntax, so enforcing "at most one" would need a hand-written raw-SQL migration step for no
behavioral gain over a single foreign key.

## 3. A `GoalEntry` records its origin via `sourceTransactionId`

**Decision**: Add `GoalEntry.sourceTransactionId` — nullable, `@unique`, FK → `Transaction`,
`onDelete: Cascade`. Add the matching back-relation `linkedGoalEntry` on `Transaction`.

**Rationale**:
- `@unique` guarantees at most one linked entry per transaction — the backfill (FR-007) can run
  repeatedly without ever duplicating a link, and "not yet linked" is a single, simple query:
  `Transaction` rows with `category: epargne`, `type: expense`, `linkedGoalEntry: null`.
- `onDelete: Cascade` backs FR-010 (deleting the source expense removes the linked
  contribution) at the database level. The recorded business logic still performs the removal
  explicitly inside the same `prisma.$transaction` as the transaction delete, so the goal's
  `version` is bumped consistently with every other write to it (Decision 5) — the cascade is a
  safety net, not the only place this happens.
- `sourceTransactionId: null` is exactly "a manually recorded entry," with no new column needed
  to distinguish origin for FR-009/FR-011/SC-004 ("automatique" vs. "manuel" in the UI).

## 4. A scoped exception to the existing "`GoalEntry` is immutable" decision

**Decision**: An auto-linked entry's `amountCents` and `date` **are** updated in place when its
source `Transaction`'s amount or date changes (FR-008). This never applies to a manually
entered entry (`sourceTransactionId: null`) — there is still no edit endpoint for those; the
005 decision stands unchanged for them. `GoalEntry` gains an `updatedAt` column (it had none)
so this in-place update stays auditable.

**Rationale**: 005's immutability rule (`specs/005-savings-goals/research.md` #6) exists so a
*person* cannot silently rewrite recorded savings history — a correction goes through an
opposite-direction entry instead. An auto-linked entry is not independent history: it is a
mirror of its source `Transaction`, which already keeps its own full edit trail (`version`,
`updatedAt` in `transactions.service.ts`). Letting the mirror drift from the transaction it
represents would itself be the money-math inconsistency Constitution Principle I forbids —
updating it in place is what keeps the ledger accurate, not what threatens it.

**Alternatives considered**: Deleting and recreating the linked entry on every edit (instead of
updating in place) was rejected — it would needlessly change the entry's `id` and `createdAt`
on something as small as a note-free amount correction, with no benefit over an in-place update
restricted to the two fields that mirror the transaction.

## 5. Category change and deletion reuse the same create/remove paths, not new branches

**Decision**: FR-009 (category changes away from/into "Épargne") and FR-010 (deletion) are both
expressed as calls to the same two primitives already needed for FR-003/FR-007: *link* (create
a `GoalEntry` for a transaction that doesn't have one) and *unlink* (remove a transaction's
linked entry). A category change away from "Épargne" calls *unlink*; a category change into it
calls *link*; a deleted transaction calls *unlink*; an edited amount/date on an already-linked
transaction calls the Decision 4 in-place update.

**Rationale**: Keeps exactly one small *link*/*unlink*/*update* routine instead of four
near-duplicate implementations scattered across `editTransaction`'s branches — the kind of
duplication Constitution Principle V ("Simplicity & Editorial Restraint") and this project's
existing precedent (one shared helper reused by every caller, e.g. `computeGoalSummary`) both
discourage.

## 6. Recurring-generated "Épargne" transactions reuse the same link routine

**Decision**: `generateDueTransactions` (`recurring-rules/generation.service.ts`) keeps its
existing `prisma.transaction.createMany({ ..., skipDuplicates: true })` call unchanged, then
re-reads the batch it just inserted — `findMany({ where: { recurringRuleId: rule.id, date: {
in: due } } })` — and runs Decision 5's *link* step on every row in that batch whose category is
`epargne`.

**Rationale**: Resolves the clarification that a recurring-generated "Épargne" transaction must
link exactly like a manually entered one (FR-003), without duplicating the linking logic inline
in both the single-row `recordTransaction` path and this bulk path. `createMany` doesn't return
the rows it inserted, so a follow-up, narrowly-scoped `findMany` is the smallest way to get them
back; `due` is already the exact set of dates just generated, so the re-query is bounded and
re-running generation for the same rule is already idempotent by construction (nothing new is
in `due` the second time).

**Alternatives considered**: Switching `generateDueTransactions` from `createMany` to a
per-date `create` loop, so each insert could call the link step immediately, was rejected — it
would change an existing, already-tested routine's write shape (one bulk statement vs. N
individual ones) purely to get return values a follow-up query already provides for free.

## 7. The Dashboard must not double-count a linked contribution

**Decision**: `netGoalHoldingsCents` (`dashboard/dashboard.service.ts`) sums only `GoalEntry`
rows with `sourceTransactionId: null` — i.e., manual contributions/withdrawals. Auto-linked
contributions are excluded from this sum.

**Rationale**: `rawCurrentBalanceCents` already subtracts an "Épargne" expense `Transaction`'s
amount, the same as any other expense. If `netGoalHoldingsCents` also subtracted the
`GoalEntry` that mirrors it, the same euro would leave `currentBalanceCents` twice — a
double-counting bug this feature would introduce, which Constitution Principle I (deterministic,
auditable money math) treats as a correctness regression requiring a test, not a style choice.
A manual contribution (`sourceTransactionId: null`) keeps moving the balance exactly once, via
`GoalEntry`, exactly as 005 already shipped and tests.

**Alternatives considered**: Excluding "Épargne"-category transactions from
`rawCurrentBalanceCents` instead (treating them as a transfer, not a real expense) was
rejected — that category predates this feature and is also used by foyers with no linked goal
at all; changing its accounting there has a far bigger blast radius than excluding the new,
feature-local `GoalEntry` rows from one sum inside this feature's own code.

## 8. Permission model: any foyer member, no admin gate

**Decision**: Designating or clearing the default savings goal reuses `requireFoyerMember`
only — the same middleware every other Savings Goals operation already uses. No
`requireFoyerAdmin` check is added.

**Rationale**: Matches the clarified answer and keeps this operation consistent with every
other Savings Goals write (create/edit/delete/entries), none of which are role-gated today;
singling out the default-goal toggle for an admin-only rule would be a new, inconsistent
permission tier this feature has no stated reason to introduce.

## 9. API shape mirrors the existing `verified` toggle precedent exactly

**Decision**: Expose the default goal as a derived `isDefault: boolean` on every `SavingsGoal`
(computed by comparing the goal's id to the foyer's `defaultSavingsGoalId`), toggled via
`PATCH /foyers/{foyerId}/savings-goals/{goalId}/default` with body `{ isDefault: boolean,
version: number }` — version-gated against that goal's own `version`, exactly like `PATCH
/foyers/{foyerId}/transactions/{transactionId}/verified` already works for `Transaction`.
Setting `isDefault: true` clears any other goal's default status for the same foyer and
triggers the Decision 5 *link* step over every currently-unlinked "Épargne" expense (FR-007).
Setting `isDefault: false` clears the pointer only if it currently points at that goal.

A new `GET /foyers/{foyerId}/savings-goals/{goalId}/entries` endpoint lists a goal's entries
(contribution/withdrawal, amount, date, note, `recordedByUserId`) each tagged
`origin: "manual" | "automatic"` — derived from `sourceTransactionId` — for FR-011/SC-004;
it is also needed because the existing `GET .../savings-goals` list only ever returned derived
summary numbers, never the entries themselves.

**Rationale**: The default toggle is a foyer-wide, cross-goal invariant (exactly one at a time,
with its own blocking-deletion rule and its own one-time backfill side effect) — different
enough from editing a goal's own name/target/date that folding it into the existing generic
`PATCH .../savings-goals/{goalId}` would make that one endpoint responsible for two unrelated
concerns. A dedicated route mirrors the project's own precedent of a separate endpoint for a
single boolean toggle (`verified`) instead of overloading the general edit endpoint.

**Alternatives considered**: A `PUT`/`DELETE` pair instead of one `PATCH` with a boolean body
was considered and rejected for the opposite reason `setVerified` already settled this: one
`PATCH` with an explicit `isDefault` value is one route and one handler instead of two, with no
loss of clarity.
