# Data Model: Filtered Row Count on Transaction Lists

No schema change. This feature introduces no new entity, column, or index. `Transaction`
(`backend/prisma/schema.prisma`) is unchanged, including its existing `@@index([foyerId,
date])`, which the new count query reuses as-is — the same index the existing filtered list
query already relies on.

## Derived value: filtered transaction count

Not a persisted value and not a new entity: purely a read-time aggregate over existing
`Transaction` rows, recomputed on every request. There is nothing to migrate, version, or keep
in sync at rest.

| Field | Type | Computation |
|---|---|---|
| `count` | `integer` | `prisma.transaction.count({ where: buildTransactionWhere(foyerId, filters) })` — the same `where` clause `listTransactions` already builds from `type`, `category`, `dateFrom`/`dateTo`, and `q` (note search), scoped to the requesting member's foyer (research.md #1, #2). |

## Validation Rules

- `countTransactions` MUST only ever be called with a `foyerId` the requesting member belongs
  to, enforced by the existing `requireFoyerMember` middleware — identical to every other
  transactions route (Constitution Principle III).
- `countTransactions` MUST build its `where` clause from the same `buildTransactionWhere`
  helper `listTransactions` uses (research.md #2), so the two can never disagree about which
  rows match a given set of filters.
