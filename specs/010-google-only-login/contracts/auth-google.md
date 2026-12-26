# Contract: `GET /api/auth/google` and `GET /api/auth/google/callback`

Replaces `/api/auth/signup` and `/api/auth/login`. Full OAuth2 Authorization Code flow
(research.md §1) — both are browser-navigated GET endpoints, not fetch/XHR targets.

## `GET /api/auth/google`

**Query**: `invitation` (optional) — an invitation token, present only when this sign-in is
meant to also accept that invitation (contracts/invitations-accept.md).

**Behavior**:
1. Rate-limited the same way `/login` was (`limitByIp()`).
2. Generate a random nonce, store it as `req.session.googleOAuthState`.
3. If `invitation` is present, store it as `req.session.pendingInvitationToken`.
4. `302` redirect to Google's consent screen (`getGoogleAuthUrl(nonce)`), requesting the
   `openid email profile` scopes and the account chooser (`prompt=select_account`).

**Response**: always `302`, `Location` pointing at `accounts.google.com`.

## `GET /api/auth/google/callback`

**Query** (from Google): `code`, `state`, or `error` (e.g. `access_denied`).

**Behavior**:
1. If `error` is present → redirect (edge case: "unverified Google email" and "cancelled or
   denied" are both reported this way, FR-011).
2. If `state` doesn't match `req.session.googleOAuthState` → treat as a failure (same
   redirect as step 1) — missing/mismatched state is a CSRF or expired-flow signal, not a
   user-facing distinction worth exposing.
3. Exchange `code` for tokens and verify the ID token (`exchangeGoogleCode(code)`,
   research.md §1); on any failure (bad code, invalid/expired token, `email_verified` false)
   → same redirect as step 1 (FR-006, FR-011).
4. Consume (read, then clear) `req.session.googleOAuthState` and
   `req.session.pendingInvitationToken`.
5. If a pending invitation token was present → delegate to
   contracts/invitations-accept.md's callback branch instead of steps 6–7 below.
6. Otherwise, resolve/create the user via the three-step match (data-model.md,
   `findOrLinkOrCreateGoogleUser`).
7. Set `req.session.userId`; `302` redirect to `${FRONTEND_ORIGIN}/`.

## Responses

| Status | Location | When |
|---|---|---|
| 302 | `${FRONTEND_ORIGIN}/` | plain sign-in succeeded |
| 302 | `${FRONTEND_ORIGIN}/auth?error=google_failed` | denied, cancelled, CSRF/state mismatch, or Google/token verification failed, with no pending invitation |
| 302 | `${FRONTEND_ORIGIN}/invitations/<token>?error=google_failed` | same failures, but a pending invitation token was present |
| 429 | — | rate-limited (`GET /api/auth/google` only) |

No JSON body is ever returned by either endpoint; the frontend has no fetch call to make for
sign-in at all (research.md §1).

## Removed endpoints

`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/forgot-password`,
`POST /api/auth/reset-password` are deleted (FR-001/002/003). `GET /api/auth/me`,
`PATCH /api/auth/me`, `POST /api/auth/logout` are unchanged.
