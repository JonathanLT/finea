# Implementation Plan: Password Reset

**Branch**: `006-password-reset` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Two public routes in the existing `auth` module, one new table, one new email, and two pages
built from the existing signed-out components. No new dependency.

| Route | Body | Answers |
|---|---|---|
| `POST /api/auth/forgot-password` | `{ email }` | 204 always; 400 for a malformed email |
| `POST /api/auth/reset-password` | `{ token, password }` | 204; 400 password too short; 410 link expired, used, replaced or unknown |

## Design Decisions

- **Token**: same random token and SHA-256 hash as invitations (`invitationToken.ts`).
- **Table**: `password_reset_tokens`, keyed by `userId`, so a new request overwrites the
  previous link (FR-004). Using a link deletes its row, which is what makes it single-use,
  including when it is submitted twice at once.
- **Same answer for everyone** (FR-002): the route answers before looking the account up, so
  neither the response time nor an SMTP failure differs.
- **Sessions** (FR-006): deleted from connect-pg-simple's `session` table in the same
  transaction as the password change.
- **Migration**: apply with `prisma migrate deploy`. `migrate dev` sees the `session` table,
  which is not in the Prisma schema, as drift and offers to reset the database.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Not affected. |
| II. Real vs. Projected | Not affected. |
| III. Household & Member Integrity | Not affected: memberships and roles are untouched. |
| IV. Accessibility | Labels, `role="alert"` errors, `role="status"` confirmations, keyboard focus moved to the next action after a reset. |
| V. Simplicity | Reuses `AuthShell`, `IconField` and `useSubmit`; nothing decorative. |

**Result**: PASS.
