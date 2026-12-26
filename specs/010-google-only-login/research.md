# Research: Google-Only Sign-In

## 1. Google sign-in integration style

**Decision (revised)**: Use the full server-side OAuth 2.0 Authorization Code flow.
`GET /api/auth/google` redirects the browser to Google's consent screen; Google redirects
back to `GET /api/auth/google/callback` with a `code`; the backend exchanges that code for
tokens directly with Google (server-to-server, using a confidential `client_id` +
`client_secret`) and verifies the returned ID token, all via the official `google-auth-library`
npm package's `OAuth2Client` (`generateAuthUrl`, `getToken`, `verifyIdToken`).

**Rationale**:
- This is the flow the user explicitly asked for ("Google OAuth connexion"): a real
  redirect-based OAuth2 exchange with Google, not a client-side-only ID-token widget.
- `google-auth-library`'s `OAuth2Client` already implements this whole flow, so no additional
  dependency is needed beyond what §1 originally picked — only how it's used changes.
- The frontend becomes simpler than the ID-token design, not more complex: it needs no
  Google script, no client ID, and no JavaScript callback at all. "Sign in with Google" is a
  plain link to `/api/auth/google` (optionally `?invitation=<token>`, §4); the browser does a
  normal top-level navigation, through to Google and back, the same way any OAuth-protected
  site works.
- Session establishment is still identical to today's: the callback route sets
  `req.session.userId` once it knows who the person is, then redirects into the app; nothing
  about session storage, cookie lifetime, or `express-session`/`connect-pg-simple` changes
  (FR-012). `express-session`'s existing cookie (`sameSite: "lax"`) already permits a cookie
  set before the Google round trip to be read back on the callback's top-level GET, so the
  CSRF-protecting `state` value (below) can ride in the same session.
- The existing per-route rate limiter (`limitByIp()`) applies to `/api/auth/google` exactly as
  it did to `/login` today — no new rate-limiting mechanism needed.

**CSRF protection (`state`) and carrying the pending invitation across the redirect**:
`GET /api/auth/google` generates a random nonce, stores it as `req.session.googleOAuthState`,
and passes it as the OAuth `state` parameter; if called with `?invitation=<token>`, that token
is also stored as `req.session.pendingInvitationToken`. The callback rejects any request whose
`state` doesn't match the stored value, then consumes (reads and clears) both session fields.
This reuses the session middleware already wired into every request — no new signing scheme,
token store, or dependency.

**Alternatives considered**:
- Google Identity Services (GIS) ID-token widget, POSTed once to a JSON endpoint — this was
  the original decision here; superseded because the user explicitly wants the OAuth2
  Authorization Code exchange instead. It remains a valid lighter-weight option if this
  feature's scope ever narrows back to "identity only, no redirect."
- A third-party React wrapper library (e.g. `@react-oauth/google`) — rejected: with no
  frontend JavaScript needed at all for a plain redirect link, there is nothing left for such
  a wrapper to do.
- Signing `state` (and the pending invitation token) as a standalone HMAC/JWT instead of
  storing it in the session — rejected: the app already carries a session cookie on every
  request; reusing it needs no new primitive, whereas a signed token would duplicate a
  mechanism the codebase doesn't otherwise have.

## 2. Identity matching & linking model (Clarifications session 2026-12-24)

**Decision**: Add a nullable, unique `googleId` column to `User`, storing Google's `sub`
claim (the permanent account identifier). Resolution order on every Google sign-in:
1. `googleId` already matches a user → sign in to that user (FR-004).
2. No `googleId` match, but the verified email matches a pre-existing user with no
   `googleId` yet → link this `googleId` to that user, one time only (FR-005a).
3. No `googleId` or email match → create a new user with this `googleId` and email (FR-005).

**Rationale**: matches the clarified spec decision exactly; `sub` is the identifier Google
itself documents as stable across email changes, so it is the correct long-term key, while
the one-time email bridge is what lets every pre-existing password-era account migrate
without any manual step (FR-009).

**Alternatives considered**: matching by email alone (rejected in clarification — accepts an
email-recycling account-takeover risk with no corresponding benefit, since storing one extra
column costs nothing extra in the data model or the verification call).

## 3. Removing password-based auth

**Decision**: Delete `createAccount`, `verifyCredentials`, `sendPasswordReset`,
`resetPassword` from `auth.service.ts`; delete the `/signup`, `/login`, `/forgot-password`,
`/reset-password` routes from `auth.routes.ts`; drop the `PasswordResetToken` Prisma model
and table; make `User.passwordHash` nullable (existing hashes are left in place and simply
never read again, per the spec's Assumptions — not actively deleted by this feature).
`bcrypt` becomes unused anywhere in the backend once this lands, so its dependency is removed
from `backend/package.json`.

**Rationale**: FR-001/002/003/010 call for exactly this removal; leaving a dead dependency
installed has no upside. `passwordHash` stays nullable rather than being dropped outright
because dropping it would also require a data-destructive migration for existing rows, which
the spec's Assumptions explicitly defer as "a separate data-cleanup concern."

## 4. Invitation acceptance while signed out (revised)

**Decision**: `POST /api/invitations/:token/accept` now requires an existing session
(`requireAuth`) and takes no body — it only ever adds a membership to the caller's own
account, exactly like today's signed-in branch. A signed-out person instead follows the same
redirect as a plain sign-in: `GET /api/auth/google?invitation=<token>`. On the callback, once
the code is exchanged and the pending invitation token is read back from the session (§1),
the route calls `acceptInvitation(token, undefined, googlePayload)` **directly** (an in-process
service call, not a second HTTP round trip) with the already-verified payload; on success it
sets `req.session.userId` and redirects into the foyer, on a `403` (FR-008 email mismatch) or
`404`/`410`/`409` it redirects back to the invitation page with an `?error=` code. `email`
case-insensitive matching against `invitation.email` and the three-step match from §2 are
unchanged.

**Rationale**: a redirect-based OAuth flow can't carry a JSON body back from Google, so the
old "POST with a credential" shape no longer fits; routing the unauthenticated case entirely
through the same `/auth/google` redirect (which the sign-in flow already has to build) avoids
a second, parallel implementation of "verify Google, then resolve a user" — the callback
route is the one place that does it, for both entry points.

## 5. Testing Google sign-in without calling Google (revised)

**Decision**: Extract the two Google-facing calls into `backend/src/lib/googleAuth.ts`:
`getGoogleAuthUrl(state)` (wraps `generateAuthUrl`) and `exchangeGoogleCode(code)` (wraps
`getToken` + `verifyIdToken`, returning `{ googleId, email, emailVerified, firstName,
lastName }` or throwing `HttpError(401, ...)`). Tests mock this whole module in
`tests/setup.ts`, the same place `emailSender` is already globally mocked: the mocked
`getGoogleAuthUrl` returns a fake URL that still carries the real `state` in its query string
(so a test can read it straight back out of the `/api/auth/google` redirect's `Location`
header), and the mocked `exchangeGoogleCode` treats its `code` argument as a JSON-encoded
payload instead of calling Google.

`tests/helpers.ts`'s `signUp` is replaced by `signInWithGoogle(agent, email,
invitationToken?)`, which: calls `GET /api/auth/google` (optionally with `?invitation=`),
reads `state` back out of the redirect, calls `GET /api/auth/google/callback` with a
JSON-encoded fake `code` and that `state`, then — since the callback itself only redirects,
with no JSON body — calls `GET /api/auth/me` on the same agent and returns its body, so every
existing call site that does `const user = await signUp(agent, email)` keeps working
unchanged.

**Rationale**: matches the codebase's existing boundary-mocking convention exactly, and keeps
the ~15 existing test files that capture `signUp`'s return value working without per-call-site
edits — only `tests/helpers.ts` itself changes.
