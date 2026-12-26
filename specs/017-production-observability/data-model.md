# Data Model: Observabilité en production

## Entity: Signalement

Maps to spec.md's Key Entity "Signalement". One new Prisma model in
`backend/prisma/schema.prisma`, following the existing `ImportBatch` pattern (a new table,
no change to any existing table).

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `String` (cuid) | PK | Same id convention as every other model in the schema. |
| `severity` | enum: `financier` \| `erreur` \| `performance` | required | `financier` = FR-001 (échec de calcul financier); `erreur` = FR-002/FR-009 (erreur applicative générale, y compris non catégorisée); `performance` = FR-006. Drives FR-001's "distinction par niveau de gravité." |
| `fingerprint` | `String` | required, **unique** | Grouping key per FR-003/Clarification 3 ("même type d'erreur, même endroit dans le code"): `${severity}:${operation}:${errorType}` for `financier`/`erreur`, `${severity}:${route}` for `performance`. The upsert key — same fingerprint forever updates the same row (no time window, per Clarification 3). |
| `operation` | `String` | required | The operation/route/function at fault (FR-004: "l'opération effectuée"). |
| `detail` | `String` (text) | required | Technical detail: error message + stack (or, for `performance`, the observed vs. baseline duration). Satisfies FR-004's "détail technique... suffisants pour en identifier la cause." |
| `foyerId` | `String` | nullable, plain column (no Prisma relation, no DB-level FK constraint) | Set when the triggering request was scoped to one foyer; `null` for foyer-independent errors (e.g. startup — Edge Cases). Only this foyer's id is stored, never its data, so no other foyer's data can appear in the same signalement (FR-005). Deliberately not a `@relation` to `Foyer` — see Relationships below. |
| `recordReference` | `String` | nullable | Free-form identifier of the specific record involved (e.g. a transaction id), by reference only, never the record's own fields (FR-005, research.md Decision "no cross-foyer data leakage"). |
| `occurrenceCount` | `Int` | required, default `1` | Incremented on every upsert of the same `fingerprint` (FR-003/SC-006). |
| `firstSeenAt` | `DateTime` | required, set on insert | |
| `lastSeenAt` | `DateTime` | required, updated on every upsert | |

No `status`/resolution field — per Clarification 2, a signalement is an immutable log
entry; the operating team tracks resolution in its own tooling, not in this table.

No lifecycle/state machine: a row is created once (first occurrence of a fingerprint) and
only ever has `occurrenceCount`/`lastSeenAt`/`detail` touched afterward (`detail` refreshed
to the latest occurrence's message, so it always reflects the most recent failure of that
kind). No deletion path in this iteration (research.md Decision 7 — retention is satisfied
by never deleting, not by a pruning job).

### Relationships

- `Signalement.foyerId` is a **plain scalar column, not a Prisma `@relation` to `Foyer`**
  — deliberately, not an oversight. Every existing FK to `Foyer` in this schema is declared
  `onDelete: Cascade` (`Transaction`, `Invitation`, `FoyerMembership`, `SavingsGoal`,
  `GoalEntry`, `RecurringRule`), and `deleteFoyer()` is a real, reachable code path
  (`backend/src/modules/foyers/foyers.service.ts`). A true relation here would either
  cascade-delete the signalement the moment its foyer is removed (losing exactly the audit
  trail this feature exists to keep) or require an `onDelete` choice that contradicts the
  requirement below. Declaring `foyerId` as a bare `String?` with no relation avoids that
  choice entirely: a signalement referencing a since-deleted foyer simply keeps its old
  `foyerId` value, consistent with 014's pattern of keeping activity-log entries
  self-contained after the referenced record is gone. No back-relation is added on `Foyer`
  either (access is direct-DB only, research.md Decision 6).

### Validation rules (from Functional Requirements)

- `severity`, `fingerprint`, `operation`, `detail` are always required — a signalement with
  no technical content would fail FR-004/SC-004.
- `fingerprint` uniqueness is what implements FR-003's grouping — enforced at the database
  level (`@unique`), not just in application logic, so a race between two near-simultaneous
  occurrences of a brand-new fingerprint cannot create two rows (the second upsert hits the
  unique constraint and becomes an update).

## No other entities

This feature introduces no other persisted entity and changes no existing one. The
in-memory rolling latency window (research.md Decision 5) is process memory, not a
database table — it is a derived, disposable baseline, not a record the spec requires to
survive a restart.
