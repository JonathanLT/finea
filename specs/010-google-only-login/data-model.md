# Data Model: Google-Only Sign-In

## User (modified)

| Field | Type | Change | Notes |
|---|---|---|---|
| `id` | `String` (uuid) | unchanged | |
| `email` | `String` (unique) | unchanged | display identity; one-time linking bridge (FR-005a) |
| `googleId` | `String?` (unique) | **new** | Google's permanent `sub` claim; null until first Google sign-in links it; primary match key (FR-004) |
| `passwordHash` | `String?` | **now nullable** | required pre-feature; new Google-only accounts never set it; existing hashes left in place, unread (Assumptions) |
| `firstName` | `String?` | unchanged | |
| `lastName` | `String?` | unchanged | |
| `createdAt` | `DateTime` | unchanged | |

**Validation rules**:
- `googleId`, once set on a user, is never overwritten or cleared by this feature.
- A sign-in resolves to at most one user: by `googleId` first, then by email only when no
  user yet holds that `googleId` and the matched user has no `googleId` of its own
  (data-model enforcement of FR-004/005/005a — see research.md §2).

**Relationships**: unchanged — `memberships`, `sentInvitations`, `recordedTransactions`,
`recurringRules`, `savingsGoals`, `goalEntries` all still hang off `User.id`.

**Removed relationship**: `passwordResetToken` (the model it pointed to is removed below).

## PasswordResetToken (removed)

Dropped entirely, table included — password reset no longer exists (FR-003).

## Invitation (unchanged shape, changed acceptance path)

No schema change. A signed-out acceptance no longer POSTs any credential at all — it goes
through the `GET /api/auth/google?invitation=<token>` redirect instead (see `contracts/`).

## Transient session state (not persisted, not a Prisma model)

Two fields live only on `req.session` for the duration of one OAuth round trip, via the
existing `express-session` + `connect-pg-simple` store (same session table every other
signed-in request already uses):

| Field | Type | Lifetime |
|---|---|---|
| `googleOAuthState` | `string` | set by `GET /api/auth/google`; consumed (read + cleared) by the callback; CSRF check |
| `pendingInvitationToken` | `string?` | set only when `?invitation=` was given; consumed by the callback to route into `acceptInvitation` instead of plain sign-in |

Neither field is ever written to a `User` row or any other table.

## Prisma migration shape

```prisma
model User {
  id           String   @id @default(uuid())
  email        String   @unique
  googleId     String?  @unique
  passwordHash String?
  firstName    String?
  lastName     String?
  createdAt    DateTime @default(now())

  memberships          FoyerMembership[]
  sentInvitations      Invitation[]
  recordedTransactions Transaction[]
  recurringRules       RecurringRule[]
  savingsGoals         SavingsGoal[]
  goalEntries          GoalEntry[]

  @@map("users")
}
```

(`PasswordResetToken` model and its `@@map("password_reset_tokens")` table are deleted.)

A generated migration will: add nullable `google_id` column with a unique index, drop the
`NOT NULL` constraint on `password_hash`, and drop the `password_reset_tokens` table.
