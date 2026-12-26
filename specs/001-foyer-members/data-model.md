# Data Model: Foyer & Members

## User

The account of a person using Finéa. Prerequisite infrastructure for this feature (every
story assumes an authenticated actor), not itself a story-bearing entity in the spec.

| Field | Type | Rules |
|---|---|---|
| id | UUID | Primary key |
| email | string | Required, unique, valid email format |
| passwordHash | string | Required (bcrypt hash); never exposed in any response |
| createdAt | timestamp | Set on creation |

## Foyer

Maps to the spec's **Foyer** entity: a household that shares one budget.

| Field | Type | Rules |
|---|---|---|
| id | UUID | Primary key |
| name | string | Required, 1–100 characters |
| createdAt | timestamp | Set on creation |

Relationships: has many `FoyerMembership`; has many `Invitation`.

## FoyerMembership

Maps to the spec's **Member** entity: the link between a `User` and a `Foyer`, carrying a
role scoped to that one foyer.

| Field | Type | Rules |
|---|---|---|
| id | UUID | Primary key |
| userId | UUID | Required, references `User` |
| foyerId | UUID | Required, references `Foyer` |
| role | enum(`admin`, `member`) | Required |
| joinedAt | timestamp | Set on creation |

Constraints:
- Unique on `(userId, foyerId)` — a user has at most one membership row per foyer (FR-008
  allows many foyers, never two rows for the *same* foyer).
- At least one `FoyerMembership` with `role = admin` per `foyerId` at all times, and there
  may be more than one (FR-009), enforced at the service layer: creating a foyer inserts its
  first membership as `admin` (FR-001); promoting a member to admin (FR-010) only sets that
  row's `role` to `admin` and never touches the promoting admin's own row; no code path may
  remove the last remaining `admin` row for a foyer that still has any members (FR-012).

State transitions:
- `member` → `admin`: via the admin-initiated promotion action (FR-010); the promoting
  admin's own row is unaffected, so a foyer may end up with several `admin` rows.
- A membership row is deleted when: a non-admin member leaves (FR-006), an admin who is not
  the foyer's only admin leaves, an admin removes another member — admin or not (FR-010), or
  the foyer itself is deleted (cascades, FR-011).
- An `admin` row may not be deleted (by leaving or by removal) if it is the foyer's only
  remaining `admin` row and other memberships still exist (FR-012); that admin must first
  promote another member, or the foyer must be deleted when they are its sole member.

## Invitation

Maps to the spec's **Invitation** entity: a pending request for a specific email address to
join a specific foyer.

| Field | Type | Rules |
|---|---|---|
| id | UUID | Primary key |
| foyerId | UUID | Required, references `Foyer` |
| email | string | Required, valid email format |
| invitedByUserId | UUID | Required, references `User` (must hold `admin` role on `foyerId` at creation time) |
| tokenHash | string | Required, SHA-256 hash of the random invitation token; unique |
| status | enum(`pending`, `accepted`, `expired`, `cancelled`) | Required, default `pending` |
| createdAt | timestamp | Set on creation |
| expiresAt | timestamp | Set to `createdAt + 7 days` (FR-004) |

Constraints:
- At most one row with `status = pending` per `(foyerId, email)` pair — re-inviting the same
  address while a pending invitation exists refreshes that row's `tokenHash`/`expiresAt`
  instead of inserting a duplicate (FR-002 edge case).
- Inviting an email that already has a `FoyerMembership` on that `foyerId` is rejected before
  any row is written (edge case: "already belongs to the foyer").

State transitions:
- `pending` → `accepted`: invitee uses a valid, unexpired token; a `FoyerMembership` with
  `role = member` is created for them in the same transaction (FR-003). Accepting does not
  touch any of the invitee's other `FoyerMembership` rows (FR-008).
- `pending` → `expired`: `expiresAt` has passed at the time of a lookup/accept attempt
  (checked lazily on read, no background job needed at this scale) (FR-004).
- `pending` → `cancelled`: the foyer's admin cancels it before it is accepted or expires
  (FR-010).
- `accepted`, `expired`, and `cancelled` are terminal; none of them can be accepted again.
