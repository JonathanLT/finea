# Data Model: Transaction Tracking

## Transaction

Maps to the spec's **Transaction** entity: a single recorded money movement belonging to
one foyer.

| Field | Type | Rules |
|---|---|---|
| id | UUID | Primary key |
| foyerId | UUID | Required, references `Foyer`; every transaction belongs to exactly one foyer (FR-003, Constitution III) |
| recordedByUserId | UUID | Required, references `User`; the member who recorded it (FR-003) — kept even if that membership is later removed (spec Assumptions) |
| type | enum(`expense`, `income`) | Required (FR-001) |
| category | enum(`logement`, `alimentation`, `transport`, `loisirs`, `sante`, `abonnements`, `shopping`, `epargne`, `autre`, `salaire`, `autres_revenus`) | Required; MUST be one of the two subsets valid for `type` — `logement`/`alimentation`/`transport`/`loisirs`/`sante`/`epargne`/`autre` for `expense`, `salaire`/`autres_revenus` for `income` (FR-001; validated at the request layer, see research.md) |
| amountCents | integer | Required, minimum 1 (strictly positive, FR-001 Acceptance Scenario 3); stored as integer centimes, EUR assumed (Constitution I, FR-011) |
| date | date | Required; any day — past, today, or future (spec Assumptions) |
| note | string | Optional, free text (FR-002) |
| verified | boolean | Required, default `false` (FR-008) |
| version | integer | Required, default `1`; incremented by the server on every successful edit, used for optimistic-concurrency conflict detection (FR-012, research.md) |
| createdAt | timestamp | Set on creation (FR-003) |
| updatedAt | timestamp | Set on creation, refreshed on every edit |

Relationships: belongs to one `Foyer`; belongs to one `User` (`recordedByUserId`), the
member who recorded it.

Constraints:
- `amountCents >= 1` — a zero or negative amount is rejected at the request layer before
  persistence (FR-001).
- `category` must belong to the subset valid for `type`; a mismatched pair (e.g., `type:
  income` with `category: transport`) is rejected at the request layer (FR-001).
- Only a member of `foyerId` may create, view, edit, delete, or verify a transaction
  (FR-010, Constitution III) — enforced by the existing `requireFoyerMember` middleware,
  reused unchanged from the Foyer & Members feature.
- No role restriction beyond foyer membership: any member — not only the one who recorded
  it — may edit, delete, or (un)verify any transaction in their foyer (FR-006, FR-007,
  FR-008).

State transitions:
- `verified: false` → `true`: any member of the foyer marks it verified (FR-008).
- `verified: true` → `false`: any member of the foyer removes the verified mark (FR-008).
- Any field edit (`type`, `category`, `amountCents`, `date`, `note`) by any member of the
  foyer: allowed, conditional on the caller's submitted `version` still matching the
  current stored `version`; on success `version` increments by 1 and `updatedAt` refreshes
  (FR-006, FR-012). A mismatched `version` is rejected with a conflict instead of applying
  the edit (FR-012).
- Deletion: any member of the foyer permanently removes a transaction, also conditional on
  a matching `version` (FR-007, FR-012). A mismatched `version` is rejected with a conflict.
- A transaction is never implicitly deleted or modified when its `recordedByUserId`'s
  membership is removed — it remains part of the foyer's shared history (spec Assumptions).

## Category (fixed enum, not a separate table)

Maps to the spec's **Category** entity. Modeled as a single Prisma/Postgres enum rather than
a table (research.md), since the list is fixed and has no user-facing management UI in this
feature.

| Value | Applies to type |
|---|---|
| `logement` | expense |
| `alimentation` | expense |
| `transport` | expense |
| `loisirs` | expense |
| `sante` | expense |
| `abonnements` | expense |
| `shopping` | expense |
| `epargne` | expense |
| `autre` | expense |
| `salaire` | income |
| `autres_revenus` | income |
