# Data Model: Épargne illimitée et virements automatiques dépense → épargne

One migration, touching three existing models (`Foyer`, `SavingsGoal`'s companion `GoalEntry`,
and indirectly `Transaction` via a new back-relation). No existing column changes type or is
removed. `SavingsGoal` itself gains no new persisted column — its "default" status is derived
from `Foyer.defaultSavingsGoalId` (research.md #2).

## Entities

### `Foyer` (existing — one new column)

| Field | Type | Notes |
|---|---|---|
| `defaultSavingsGoalId` | `string?` (uuid) | **NEW.** FK → `SavingsGoal`, `onDelete: Restrict` (FR-013). `null` means no default is designated yet (FR-006). At most one foyer-wide value, so at most one default goal (research.md #2). |

### `SavingsGoal` (existing — unchanged columns, one derived API field)

No new persisted column. The API response gains:

| Field | Type | Computation |
|---|---|---|
| `isDefault` | `boolean` | `goal.id === foyer.defaultSavingsGoalId` (research.md #2, #9). |

### `GoalEntry` (existing — two new columns)

| Field | Type | Notes |
|---|---|---|
| `sourceTransactionId` | `string?` (uuid) | **NEW.** FK → `Transaction`, `@unique`, `onDelete: Cascade` (research.md #3). `null` = manually recorded entry (unchanged 005 behavior). Non-null = auto-linked to that "Épargne" expense. |
| `updatedAt` | `datetime` | **NEW.** `@updatedAt`. Only ever changes for an auto-linked entry, when Decision 4's in-place sync runs (FR-008). A manually recorded entry's `updatedAt` never moves, since it is still never edited. |

The API response gains:

| Field | Type | Computation |
|---|---|---|
| `origin` | `"manual" \| "automatic"` | `sourceTransactionId == null ? "manual" : "automatic"` (FR-011, SC-004). |

### `Transaction` (existing — one new back-relation, no new column)

| Field | Type | Notes |
|---|---|---|
| `linkedGoalEntry` | `GoalEntry?` | **NEW relation** (reverse side of `GoalEntry.sourceTransactionId`). Lets the *link*/*unlink* routine (research.md #5) and the FR-007 backfill query find "Épargne expenses without a contribution yet" with `WHERE category = epargne AND type = expense AND linkedGoalEntry IS NULL`, with no new column on `Transaction` itself. |

The API response gains:

| Field | Type | Computation |
|---|---|---|
| `linkedGoalEntryId` | `string \| null` | `transaction.linkedGoalEntry?.id ?? null`. Lets the frontend detect an unlinked "Épargne" expense (FR-006's nudge) from the transactions list it already fetches, with no new endpoint. |

## The link / unlink / sync routine (research.md #5)

One routine, called from every place a `Transaction`'s category/amount/date can end up
"Épargne" or stop being "Épargne." Not a new HTTP endpoint — an internal service function
shared by `transactions.service.ts` and `recurring-rules/generation.service.ts`.

- **link(transaction)** — preconditions: `transaction.category === "epargne"`,
  `transaction.type === "expense"`, the foyer has a `defaultSavingsGoalId`, and the transaction
  has no `linkedGoalEntry` yet. Effect, in one `prisma.$transaction`: bump the default goal's
  `version`; create a `GoalEntry` with `type: "contribution"`, `amountCents:
  transaction.amountCents`, `date: transaction.date`, `sourceTransactionId: transaction.id`.
- **unlink(transaction)** — preconditions: `transaction.linkedGoalEntry` exists. Effect, in one
  `prisma.$transaction`: bump that entry's goal's `version`; delete the `GoalEntry`.
- **sync(transaction)** — preconditions: `transaction.linkedGoalEntry` exists and the
  transaction's `amountCents` and/or `date` changed. Effect: update the linked `GoalEntry`'s
  `amountCents`/`date` to match (Decision 4), bumping the goal's `version`.

Call sites:

| Caller | When |
|---|---|
| `recordTransaction` | After creating a new "Épargne" expense → **link**. |
| `editTransaction` | Category leaves "Épargne" → **unlink**. Category enters "Épargne" → **link**. Still "Épargne" and amount/date changed → **sync**. |
| `deleteTransaction` | Deleting a linked "Épargne" expense → **unlink** (before the delete, in the same `prisma.$transaction`; the FK's `onDelete: Cascade` is a safety net, not the recorded path — research.md #3). |
| `generateDueTransactions` | After the existing `createMany`, re-query the just-inserted batch and **link** every row in it whose category is "Épargne" (research.md #6). |
| *designate default* (below) | **link** every currently-unlinked "Épargne" expense the foyer already has (FR-007's one-time backfill — same primitive as a single transaction becoming linked, just run over a batch). |

## Designating/clearing the default goal (research.md #9)

1. **Set `isDefault: true` on goal `G`** (version-gated against `G.version`), in one
   `prisma.$transaction`:
   - If another goal `H` is currently the default, nothing changes on `H` itself (no column to
     clear on a `SavingsGoal` — see "no new persisted column" above).
   - Set `Foyer.defaultSavingsGoalId = G.id`.
   - Bump `G.version` once for this request (matches 005's one-bump-per-write pattern — see
     research.md's "Alternatives considered" under Decision 9 for why a batch backfill is one
     bump, not one per entry created).
   - Run the backfill: every `Transaction` with `foyerId`, `category: epargne`, `type:
     expense`, `linkedGoalEntry: null` gets **link**ed to `G`.
2. **Set `isDefault: false` on goal `G`** (version-gated against `G.version`): if
   `Foyer.defaultSavingsGoalId !== G.id`, no-op (idempotent); otherwise set it to `null` and
   bump `G.version`. Entries already linked to `G` are untouched — they stay linked to `G`
   (FR-007's wording only ever adds links, it never moves one).
3. **Delete goal `G`** (FR-013): rejected with `400` if `Foyer.defaultSavingsGoalId === G.id`,
   before attempting the delete — the `onDelete: Restrict` FK is the database-level backstop if
   this check is ever bypassed.

## Dashboard integration (extends `netGoalHoldingsCents`, research.md #7)

```
netGoalHoldingsCents(foyerId, asOf) =
  Σ GoalEntry.amountCents where foyerId, date <= asOf, type = contribution, sourceTransactionId IS NULL
  − Σ GoalEntry.amountCents where foyerId, date <= asOf, type = withdrawal,   sourceTransactionId IS NULL
```

The only change from 005's formula is the added `sourceTransactionId IS NULL` filter on both
halves. An auto-linked contribution's effect on `currentBalanceCents` already happened once,
through its source "Épargne" `Transaction` being an ordinary expense — adding it a second time
here would double-count it (research.md #7). Withdrawals are never auto-linked (no FR describes
an automatic withdrawal trigger), so the filter is a no-op for them today; it is still applied
for symmetry and to stay correct if a future feature ever introduces one.

## Validation Rules (additions to 005's existing rules)

- `Foyer.defaultSavingsGoalId`, when set, MUST reference a `SavingsGoal` belonging to that same
  `Foyer` (enforced by the FK plus the existing `requireFoyerMember`-scoped goal lookup already
  used by every other Savings Goals write).
- A `SavingsGoal` MUST NOT be deleted while `Foyer.defaultSavingsGoalId` points to it (FR-013).
- A `GoalEntry.sourceTransactionId`, when set, MUST be unique across all `GoalEntry` rows (at
  most one linked contribution per transaction — enforced by the `@unique` constraint, backing
  FR-007's "pas dupliquées").
- **link** MUST NOT run for a transaction whose foyer has no `defaultSavingsGoalId` (FR-006) —
  the transaction is still recorded normally; it simply stays unlinked until a default exists,
  at which point the backfill step picks it up.
