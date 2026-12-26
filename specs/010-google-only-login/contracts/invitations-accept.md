# Contract: Invitation acceptance (changed)

Signed-in and signed-out acceptance now go through two different endpoints — there is no
longer one endpoint that branches on session state.

## `POST /api/invitations/:token/accept` (signed-in only)

- **Auth**: now requires an existing session (`requireAuth`). Removed: the whole signed-out,
  password-collecting branch this endpoint used to have.
- **Body**: none.
- **Behavior**: unchanged from today's signed-in branch — adds a membership to the caller's
  account; `409` if already a member; `404`/`410` if the invitation is gone or expired.

## `GET /api/auth/google?invitation=<token>` → `GET /api/auth/google/callback` (signed-out)

A signed-out person accepting an invitation clicks a link to
`/api/auth/google?invitation=<token>` instead of submitting any form
(contracts/auth-google.md). On the callback, once the code is exchanged and
`pendingInvitationToken` is read back from the session:

1. Look up the invitation by `token`; `404`/`410` behavior (gone, expired, cancelled) is
   unchanged, surfaced as a redirect (table below).
2. The verified Google email MUST case-insensitively match `invitation.email`, or the person
   is refused (FR-008) — surfaced as a redirect, not a `403` JSON body, since this is a
   browser navigation.
3. On a match, resolve/create the user via the three-step match (data-model.md) — this now
   also covers a pre-existing password-era account under the invited email, which used to be
   rejected outright (research.md §4).
4. Add the membership and mark the invitation accepted, exactly as today; set
   `req.session.userId`.

## Responses (the callback's invitation branch)

| Redirect target | When |
|---|---|
| `${FRONTEND_ORIGIN}/foyers/<foyerId>/members` | membership added, invitation accepted |
| `${FRONTEND_ORIGIN}/invitations/<token>?error=email_mismatch` | verified email doesn't match the invitation's (FR-008); the invitation page already shows the expected email via its existing preview, so no extra detail needs to ride in the query string |
| `${FRONTEND_ORIGIN}/invitations/<token>?error=invalid` | invitation not found, expired, or cancelled |
| `${FRONTEND_ORIGIN}/invitations/<token>?error=already_member` | caller's resolved account already belongs to this foyer |
| `${FRONTEND_ORIGIN}/invitations/<token>?error=google_failed` | Google denied/cancelled, or token verification failed (contracts/auth-google.md) |
