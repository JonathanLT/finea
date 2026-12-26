# Implementation Plan: Google-Only Sign-In

**Branch**: `010-google-only-login` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/010-google-only-login/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Replace email/password sign-in, self-service signup, and password reset with "Sign in with
Google" as the only way in, via a full OAuth2 Authorization Code exchange with Google
(`google-auth-library`'s `OAuth2Client`): a redirect to Google, a callback that exchanges the
returned code for tokens and verifies the ID token, resolving the account by a permanent
`googleId` on `User`, falling back once to an email match for pre-existing password-era
accounts (research.md §2). Invitation acceptance while signed out goes through the same
redirect instead of collecting a password. Session establishment, storage, and all other
auth-adjacent endpoints (`/me`, `/logout`) are unchanged.

## Technical Context

**Language/Version**: TypeScript 5.6, Node.js (ESM) backend, React 19 frontend

**Primary Dependencies**: Express 4, Prisma 5 + `pg`, `express-session` + `connect-pg-simple`,
`zod` 4, **new**: `google-auth-library` (backend — `OAuth2Client.generateAuthUrl`/`getToken`/
`verifyIdToken` drive the whole Authorization Code exchange) — no new frontend dependency and
no Google script/SDK on the frontend at all: "Sign in with Google" is a plain link to a
backend route (research.md §1)

**Storage**: PostgreSQL via Prisma — adds `User.googleId` (nullable, unique), makes
`User.passwordHash` nullable, drops `PasswordResetToken` (data-model.md); a `state` nonce and
an optional pending invitation token live transiently in the existing session store for the
duration of one OAuth round trip (data-model.md "Transient session state")

**Testing**: Vitest + Supertest (backend contract/integration/unit), Vitest + Testing
Library (frontend) — existing conventions; `backend/src/lib/googleAuth.ts` (both the
auth-URL builder and the code-exchange/verification call) mocked wholesale in
`tests/setup.ts` the same way `emailSender` already is (research.md §5)

**Target Platform**: Web — Node.js server + browser SPA, same as today

**Project Type**: Web application (backend + frontend)

**Performance Goals**: none beyond existing login-latency expectations (SC-005)

**Constraints**: the Google `client_secret` is backend-only and must never reach the
frontend bundle or logs — unlike an ID-token-only design, this flow is a confidential OAuth2
client (research.md §1); the registered redirect URI must exactly match the browser-visible
origin (quickstart.md); session cookie behavior unchanged (FR-012)

**Scale/Scope**: unchanged — same household-app scale as existing features

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
|---|---|---|
| I. Financial Accuracy & Data Integrity | No money-math, balance, or recurring-transaction logic touched | Pass |
| II. Real vs. Projected Data Separation | Not touched by this feature | Pass |
| III. Household & Member Data Model Integrity | Joining an *existing* foyer still requires an invitation (FR-007/008, unchanged gate); a brand-new Google sign-in only ever self-provisions its own account, exactly as open `/signup` does today — it does not join anyone else's foyer | Pass |
| IV. Accessibility & Inclusive Communication | "Sign in with Google" is now a plain link/button styled with the app's own `btn` classes (no third-party widget to inherit focus/contrast behavior from), so it must be checked like any other in-app button against docs/DESIGN.md before the UI change is considered done | Pass, with the standard pre-ship accessibility check (Development Workflow) |
| V. Simplicity & Editorial Restraint | Net removal of a whole form, two pages, and a password-reset flow; no decorative additions | Pass |

No violations. Complexity Tracking table is not needed.

**Post-Phase 1 re-check**: data-model.md and contracts/ add only a nullable `googleId`
column and remove the password-reset table/endpoints; nothing in the design introduces new
cross-foyer access, money-math, or real/projected-data handling. All five gates above still
pass unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/010-google-only-login/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── auth-google.md
│   └── invitations-accept.md
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma          # User.googleId (new), passwordHash nullable, PasswordResetToken removed
├── src/
│   ├── lib/
│   │   └── googleAuth.ts      # new: getGoogleAuthUrl(state), exchangeGoogleCode(code) via google-auth-library
│   └── modules/
│       ├── auth/
│       │   ├── auth.service.ts   # createAccount/verifyCredentials/sendPasswordReset/resetPassword removed;
│       │   │                     # findOrLinkOrCreateGoogleUser(...) added, reused by invitations
│       │   └── auth.routes.ts    # /signup, /login, /forgot-password, /reset-password removed;
│       │                         # GET /google and GET /google/callback added
│       └── invitations/
│           ├── invitations.routes.ts   # POST /:token/accept now requireAuth-gated, empty body
│           └── invitations.service.ts  # acceptInvitation(token, callerUserId, googlePayload?) — password param removed
└── tests/
    ├── setup.ts                 # mocks ../src/lib/googleAuth.js alongside the existing emailSender mock
    ├── helpers.ts                # signUp(...) replaced by signInWithGoogle(agent, email, invitationToken?)
    ├── contract/
    │   ├── auth.password-reset.test.ts   # removed (feature removed)
    │   └── auth.google.test.ts           # new, covers FR-004/005/005a/006/011
    └── integration/ & unit/      # existing files updated to call signInWithGoogle instead of signUp

frontend/
└── src/
    ├── components/
    │   └── GoogleSignInButton.tsx  # new: a plain <a href="/api/auth/google[?invitation=...]">, shared by
    │                                # AuthPage and AcceptInvitation — no script, no SDK, no client-side JS
    ├── pages/
    │   ├── AuthPage.tsx             # form replaced by GoogleSignInButton; reads ?error= to show a message
    │   ├── AcceptInvitation.tsx     # password field replaced by GoogleSignInButton when signed out
    │   ├── ForgotPassword.tsx       # removed
    │   └── ResetPassword.tsx        # removed
    ├── services/
    │   ├── authApi.ts               # signup/login/forgotPassword/resetPassword removed; nothing added —
    │   │                             # sign-in is a plain link now, not an API call
    │   └── foyersApi.ts             # invitationsApi.accept(token, password?) → accept(token) (requireAuth now)
    └── App.tsx                      # /forgot-password and /reset-password/:token routes removed
```

**Structure Decision**: existing `backend/` (Express + Prisma) and `frontend/` (React +
Vite) web-application layout, unchanged. This feature only adds `backend/src/lib/googleAuth.ts`
and `frontend/src/components/GoogleSignInButton.tsx` as new files; everything else is a
modification or removal within the existing `auth` and `invitations` modules and their
corresponding frontend pages/services. No frontend env var or third-party script is needed —
only `backend/.env` gains `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and
`GOOGLE_REDIRECT_URI`.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations — this table is intentionally empty.
