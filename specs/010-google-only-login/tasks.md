---

description: "Task list template for feature implementation"
---

# Tasks: Google-Only Sign-In

**Input**: Design documents from `/specs/010-google-only-login/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Flow**: full OAuth2 Authorization Code exchange with Google (research.md §1) — redirect-based,
not a POSTed ID-token credential.

**Tests**: Not explicitly requested in the spec. Tasks below include the test-file edits that
removing/changing an endpoint directly necessitates (so the suite stays green), but do not
add new opt-in test-writing tasks beyond those.

**Organization**: Tasks are grouped by user story (spec.md) to enable independent
implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Web app: `backend/src/`, `backend/tests/`, `backend/prisma/`, `frontend/src/` — per
plan.md's Project Structure.

---

## Phase 1: Setup

No new project, language, or tooling setup is needed — this feature works entirely inside
the existing `backend/` and `frontend/` projects and their existing lint/test tooling.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the Google OAuth2 code-exchange plumbing and account-matching logic that every
user story (direct sign-in, invitation acceptance, and existing-account linking) is built on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T001 [P] In `backend/prisma/schema.prisma`: add `googleId String? @unique` and change
      `passwordHash String` to `passwordHash String?` on `User`
      (data-model.md `User.googleId`, `User.passwordHash`); remove the `PasswordResetToken`
      model, its `@@map("password_reset_tokens")`, and the `passwordResetToken` relation
      field on `User`.
- [X] T002 Generate and apply the Prisma migration for T001
      (`cd backend && npx prisma migrate dev --name google_only_login`); confirm it adds a
      nullable unique `google_id` column, drops the `NOT NULL` constraint on `password_hash`,
      and drops the `password_reset_tokens` table.
- [X] T003 [P] Add `google-auth-library` to `backend/package.json` dependencies.
- [X] T004 [P] Add to `backend/.env.example` and `backend/.env`:
      `GOOGLE_CLIENT_ID="<client id>"`, `GOOGLE_CLIENT_SECRET="<client secret>"`,
      `GOOGLE_REDIRECT_URI="http://localhost:5173/api/auth/google/callback"` — all
      backend-only; no frontend env var is needed (research.md §1).
- [X] T005 Create `backend/src/lib/googleAuth.ts` exporting:
      `getGoogleAuthUrl(state: string): string`, wrapping `google-auth-library`'s
      `OAuth2Client.generateAuthUrl({ scope: ["openid", "email", "profile"], state })`; and
      `exchangeGoogleCode(code: string)`, wrapping `OAuth2Client.getToken(code)` then
      `verifyIdToken` on the returned `id_token` against `GOOGLE_CLIENT_ID` as audience,
      returning `{ googleId, email, emailVerified, firstName, lastName }` from its claims, or
      throwing `HttpError(401, ...)` on any failure (bad code, invalid/expired token, or
      Google error) (contracts/auth-google.md) (depends on T003, T004).
- [X] T006 In `backend/src/modules/auth/auth.service.ts`, add
      `findOrLinkOrCreateGoogleUser(payload)` implementing the three-step match from
      data-model.md: look up by `User.googleId`; if none, and `emailVerified` is true, look
      up an existing `User` by `User.email` with no `googleId` set and link this `googleId`
      to it (one time only); otherwise create a new `User` with this `googleId` and `email`
      (depends on T001, T002).
- [X] T007 [P] Create `frontend/src/components/GoogleSignInButton.tsx`: a plain styled
      `<a>` link to `/api/auth/google` (or `/api/auth/google?invitation=<token>` when an
      `invitationToken` prop is given) — no script, no SDK, no client-side callback
      (research.md §1).
- [X] T008 In `backend/tests/setup.ts`, add a `vi.mock("../src/lib/googleAuth.js", ...)`
      alongside the existing `emailSender` mock: `getGoogleAuthUrl` returns a fake URL that
      still carries the real `state` in its query string; `exchangeGoogleCode` treats its
      `code` argument as a JSON-encoded payload instead of calling Google (depends on T005).
- [X] T009 In `backend/tests/helpers.ts`, replace `signUp(agent, email, password)` with
      `signInWithGoogle(agent, email, invitationToken?)`: `GET /api/auth/google` (optionally
      with `?invitation=`), read `state` back out of the redirect's `Location` header,
      `GET /api/auth/google/callback` with a JSON-encoded fake `code` and that `state`, then
      `GET /api/auth/me` on the same agent and return its body (so existing call sites that
      do `const user = await signUp(agent, email)` keep working unchanged) (depends on T008).

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Sign in with Google (Priority: P1) 🎯 MVP

**Goal**: the login screen offers "Sign in with Google" as the only way in, via a real
OAuth2 redirect; it signs a person into the right account whether that account already
exists, is a pre-existing password-era account being linked for the first time, or is brand
new; cancelling/denying on Google's consent screen leaves everything unchanged.

**Independent Test**: quickstart.md "Manual validation — User Story 1" steps 1–5.

### Implementation for User Story 1

- [X] T010 [US1] Add to `backend/src/modules/auth/auth.routes.ts`:
      `GET /google` — rate-limited with the existing `limitByIp()`, generates a random nonce,
      stores it as `req.session.googleOAuthState`, redirects (302) to `getGoogleAuthUrl(nonce)`
      (T005); and `GET /google/callback` — on `error` or a `state` mismatch against
      `req.session.googleOAuthState`, redirect to `${FRONTEND_ORIGIN}/auth?error=google_failed`
      (FR-011); otherwise call `exchangeGoogleCode(code)` (T005), clear the session's OAuth
      fields, resolve the user via `findOrLinkOrCreateGoogleUser` (T006), set
      `req.session.userId`, redirect to `${FRONTEND_ORIGIN}/` (contracts/auth-google.md) —
      the `pendingInvitationToken` branch is added in US2 (T016) (depends on T005, T006).
- [X] T011 [US1] Remove the `/signup` and `/login` routes and their zod schemas from
      `backend/src/modules/auth/auth.routes.ts`; remove `createAccount` and
      `verifyCredentials` from `backend/src/modules/auth/auth.service.ts` (FR-001, FR-002).
- [X] T012 [P] [US1] In `frontend/src/pages/AuthPage.tsx`, remove the email/password form,
      the login/signup mode toggle, and the "remember me" / terms checkboxes; render
      `GoogleSignInButton` (T007) instead; read `?error=google_failed` from the URL
      (`useSearchParams`) and show an inline message when present (FR-011) (depends on
      T007).
- [X] T013 [P] [US1] In `frontend/src/services/authApi.ts`, remove `signup` and `login` —
      nothing replaces them, since sign-in is now a plain navigation link, not an API call
      (research.md §1).
- [X] T014 [US1] Update `backend/tests/contract/auth.rate-limit.test.ts` and
      `backend/tests/contract/auth.profile.test.ts` to call `signInWithGoogle` (T009) and
      `/api/auth/google` wherever they used `signUp`/`/api/auth/login`/`/api/auth/signup`
      (depends on T009, T010, T011).

**Checkpoint**: User Story 1 is fully functional and independently testable — Google
sign-in is the only way in, for new and existing accounts alike.

---

## Phase 4: User Story 2 - Accept a household invitation via Google (Priority: P2)

**Goal**: accepting an invitation while signed out goes through the same Google OAuth
redirect, carrying the invitation token along, with no password ever collected; a
mismatched email is refused and routed back to the invitation page.

**Independent Test**: quickstart.md "Manual validation — User Story 2" steps 1–4.

### Implementation for User Story 2

- [X] T015 [US2] In `backend/src/modules/invitations/invitations.service.ts`, change
      `acceptInvitation(token, callerUserId, password)` to
      `acceptInvitation(token, callerUserId, googlePayload)`: the signed-in branch
      (`callerUserId` set) is unchanged; the signed-out branch now requires `googlePayload`,
      requires its email to case-insensitively match `invitation.email` or throws
      `HttpError(403, ...)` naming that email (FR-008), then resolves/creates the user via
      `findOrLinkOrCreateGoogleUser` (T006) — after resolving, still check for an existing
      membership for that resolved user and throw the same `409` as the signed-in branch
      rather than hitting the `@@unique([userId, foyerId])` constraint; remove the `bcrypt`
      import and the password-hashing account creation it replaces (depends on T006).
- [X] T016 [US2] Extend `GET /google/callback` in `backend/src/modules/auth/auth.routes.ts`
      (T010): when `req.session.pendingInvitationToken` was set, call
      `acceptInvitation(token, undefined, googlePayload)` (T015) instead of
      `findOrLinkOrCreateGoogleUser` directly; on success set `req.session.userId` and
      redirect to `${FRONTEND_ORIGIN}/foyers/<foyerId>/members`; on an `HttpError` (403
      email mismatch, 404/410 invalid, 409 already member) redirect to
      `${FRONTEND_ORIGIN}/invitations/<token>?error=<code>` (contracts/invitations-accept.md)
      (depends on T010, T015).
- [X] T017 [P] [US2] In `backend/src/modules/invitations/invitations.routes.ts`, add
      `requireAuth` to `POST /:token/accept` and remove `acceptSchema` and all body handling
      — it now only serves the signed-in case, with no body.
- [X] T018 [P] [US2] In `frontend/src/services/foyersApi.ts`, change
      `invitationsApi.accept(token, password?)` to `accept(token)` with no body.
- [X] T019 [US2] In `frontend/src/pages/AcceptInvitation.tsx`: when signed out, replace the
      password field with `<GoogleSignInButton invitationToken={token} />` (T007); when
      signed in, keep calling `invitationsApi.accept(token)` (T018) with no body; read
      `?error=` from the URL and show a message, using the already-displayed
      `preview.invitedEmail` for the `email_mismatch` case rather than repeating it (depends
      on T007, T018).
- [X] T020 [US2] Update `backend/tests/contract/invitations.accept.test.ts` and
      `backend/tests/integration/accept-invitation.test.ts`: the signed-out case now calls
      `signInWithGoogle(agent, email, invitationToken)` (T009) and asserts on the resulting
      redirect/membership instead of a JSON body; the signed-in case asserts `POST
      /:token/accept` with no body still works and now 401s without a session; cover both
      the matching- and mismatched-email cases from contracts/invitations-accept.md (depends
      on T009, T015, T016, T017).

**Checkpoint**: User Stories 1 and 2 both work independently — sign-in and invitation
acceptance no longer ever ask for a password.

---

## Phase 5: User Story 3 - Existing account holder loses password sign-in (Priority: P3)

**Goal**: pre-existing password-era accounts stay reachable via a matching Google account
(already true functionally once Phase 2 + US1 land); every remaining password-reset screen,
endpoint, and email is removed.

**Independent Test**: quickstart.md "Manual validation — User Story 3" steps 1–4.

### Implementation for User Story 3

- [X] T021 [US3] Remove `sendPasswordReset` and `resetPassword` from
      `backend/src/modules/auth/auth.service.ts`; remove the `/forgot-password` and
      `/reset-password` routes and their zod schemas from
      `backend/src/modules/auth/auth.routes.ts` (FR-003).
- [X] T022 [P] [US3] Remove `sendPasswordResetEmail` from the `EmailSender` interface and
      `SmtpEmailSender` class in `backend/src/lib/emailSender.ts`.
- [X] T023 [P] [US3] Delete `frontend/src/pages/ForgotPassword.tsx` and
      `frontend/src/pages/ResetPassword.tsx`; remove the `/forgot-password` and
      `/reset-password/:token` routes from `frontend/src/App.tsx`.
- [X] T024 [P] [US3] Remove `forgotPassword` and `resetPassword` from
      `frontend/src/services/authApi.ts`.
- [X] T025 [US3] Delete `backend/tests/contract/auth.password-reset.test.ts`; add
      `backend/tests/integration/google-link-existing-account.test.ts`: seed a `User`
      directly via Prisma with a `passwordHash` and no `googleId`
      (data-model.md `User.passwordHash`, `User.googleId`), then call `signInWithGoogle`
      (T009) with that user's email and assert the same user id and household membership
      come back, `User.googleId` is now set, `/api/auth/signup`, `/api/auth/login`,
      `/api/auth/forgot-password`, and `/api/auth/reset-password` all now 404, and
      `POST /api/invitations/:token/accept` 401s when called signed out (depends on T009,
      T011, T017, T021).

**Checkpoint**: All three user stories are independently functional — no password path
remains anywhere in the product.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T026 [P] Remove `bcrypt` and `@types/bcrypt` from `backend/package.json` now that no
      module calls `bcrypt.hash`/`bcrypt.compare` (depends on T011, T015, T021).
- [X] T027 Run `cd backend && npm run lint && npm test` and
      `cd frontend && npm run lint && npm test`; fix anything still red.
- [X] T028 Run through quickstart.md's manual validation for all three user stories against
      a real Google OAuth client, double-checking the registered redirect URI matches
      `GOOGLE_REDIRECT_URI` exactly. Confirmed by the user: the real Google sign-in flow
      works end to end.
- [X] T029 Check `GoogleSignInButton` (now a plain in-app link, not a third-party widget) and
      the `AuthShell`/`AcceptInvitation` layouts around it for WCAG 2.2 AA contrast and full
      keyboard operability (constitution Principle IV).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Foundational (Phase 2)**: no dependencies — start immediately. BLOCKS all user stories.
- **User Story 1 (Phase 3)**: depends on Phase 2 only.
- **User Story 2 (Phase 4)**: depends on Phase 2 and on US1's `GET /google/callback` (T010)
  existing, since T016 extends that same handler rather than duplicating it.
- **User Story 3 (Phase 5)**: depends on Phase 2; T025's integration test also depends on
  US1's `/auth/google` route (T010) and old-route removal (T011) existing.
- **Polish (Phase 6)**: depends on all three user stories being complete.

### Parallel Opportunities

- Within Phase 2: T001, T003, T004 can start together; T007 has no backend dependency and
  can run alongside any of them; T005 depends on T003/T004, T006 depends on T001/T002.
- Within Phase 3: T012 and T013 can run alongside T010/T011 (different files).
- Within Phase 4: T017 and T018 can run alongside T015/T016 (different files).
- Within Phase 5: T022, T023, T024 can run alongside T021 (different files).
- US2 (Phase 4) is no longer file-independent from US1 (Phase 3) the way it was in the
  ID-token design — T016 edits the same callback handler T010 wrote — so build US1 first,
  then US2 extends it; US3 (Phase 5) is lightest done last since T025 wants US1's route in
  place.

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 2: Foundational.
2. Complete Phase 3: User Story 1.
3. **STOP and VALIDATE**: run quickstart.md's User Story 1 steps.
4. This alone already makes Google sign-in work for new accounts and silently links any
   pre-existing password-era account sharing the same email (FR-005a) — US3's remaining
   phase is cleanup of now-dead password-reset surface, not new sign-in behavior.

### Incremental Delivery

1. Phase 2 → Phase 3 (US1) → validate → ship (MVP).
2. Phase 4 (US2) → validate → ship.
3. Phase 5 (US3) → validate → ship.
4. Phase 6 (Polish).
