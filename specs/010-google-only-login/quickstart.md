# Quickstart: Google-Only Sign-In

## Prerequisites

- A Google Cloud OAuth 2.0 **Web application** client (Google Cloud Console → APIs &
  Services → Credentials), with a **client secret** — this is a confidential client
  (research.md §1), unlike a GIS-only setup.
- Add the exact callback URL to the client's "Authorized redirect URIs":
  `http://localhost:5173/api/auth/google/callback` in dev. It must be the browser-visible
  origin (`5173`, proxied by Vite to the backend at `3001`), not the backend's own port —
  Google redirects the browser there directly.
- Env vars, **backend only** — the frontend needs no Google-related env var at all
  (research.md §1):
  - `backend/.env`:
    ```
    GOOGLE_CLIENT_ID="<the client id>"
    GOOGLE_CLIENT_SECRET="<the client secret>"
    GOOGLE_REDIRECT_URI="http://localhost:5173/api/auth/google/callback"
    ```

## Setup

```bash
cd backend && npm run prisma:migrate   # adds users.google_id, drops password_reset_tokens
cd backend && npm run dev              # :3001
cd frontend && npm run dev             # :5173
```

## Manual validation — User Story 1 (sign in with Google)

1. Open `http://localhost:5173/auth`. The page shows only a "Se connecter avec Google" link
   — no email/password form, no "Créer un compte" toggle, no page-load script from Google.
2. Click it: the browser navigates away to Google's consent screen (a real top-level
   navigation, not a popup/widget), then back to `/api/auth/google/callback`, then to `/`.
3. Expect: landed on `/`, a new household/account exists (data-model.md), `GET
   /api/auth/me` returns that account's profile.
4. Sign out, sign in again with the same Google account. Expect: same account (now matched
   by `googleId`, contracts/auth-google.md).
5. Click the Google link and cancel/deny on Google's consent screen. Expect: back on
   `/auth?error=google_failed`, signed out, a readable error message, no account created
   (FR-011).

## Manual validation — User Story 2 (invitation via Google)

1. As an existing admin, invite a new email to a foyer (unchanged flow).
2. Open the invitation link signed out. Expect: no password field; a "Se connecter avec
   Google" link, invited email shown.
3. Click it and sign in with a Google account matching the invited email. Expect: redirected
   through Google and back, landing on the foyer's members page, invitation marked accepted
   (contracts/invitations-accept.md).
4. Repeat with a Google account using a *different* email. Expect: redirected back to
   `/invitations/<token>?error=email_mismatch`; the page's own invited-email display already
   tells the person which address to use; no membership added (FR-008).

## Manual validation — User Story 3 (pre-existing password account)

1. Using `prisma studio` or the seed script, note an existing user's email (pre-migration
   row, `googleId` null, `passwordHash` set).
2. Sign in at `/auth` with a Google account sharing that exact email.
3. Expect: signed into that same user (`id` unchanged), that user's `googleId` is now set
   (one-time link, FR-005a), their household data is unchanged.
4. Confirm `/api/auth/signup`, `/api/auth/login`, `/api/auth/forgot-password`,
   `/api/auth/reset-password` all now 404, and that `POST /api/invitations/:token/accept`
   now 401s when called signed-out.

## Automated tests

- `backend/tests/setup.ts` mocks `../src/lib/googleAuth.js` wholesale (`getGoogleAuthUrl`,
  `exchangeGoogleCode`) the same way it already mocks `emailSender` — see research.md §5.
- Replace `tests/helpers.ts`'s `signUp(agent, email, password)` with
  `signInWithGoogle(agent, email, invitationToken?)`, which drives the two-request redirect
  dance (`GET /api/auth/google` → read `state` from the `Location` header → `GET
  /api/auth/google/callback`) with a fabricated, JSON-encoded `code`, then calls
  `GET /api/auth/me` on the same agent and returns its body — so every existing call site
  that does `const user = await signUp(agent, email)` keeps working unchanged.
- Run `cd backend && npm test` and `cd frontend && npm test`.
