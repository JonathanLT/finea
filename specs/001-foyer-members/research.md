# Phase 0 Research: Foyer & Members

Stack baseline (Node.js/TypeScript backend + frontend, separate projects) was chosen directly
by the user. Everything below resolves the remaining implementation-level unknowns needed to
fill in Technical Context.

## Backend web framework

**Decision**: Express 4, with a few small hand-written middleware functions
(`requireAuth`, `requireFoyerMember`, `requireFoyerAdmin`) instead of a framework-level
guard/decorator system.

**Rationale**: This feature's authorization logic is "is there a session?" → "is this user a
member of :foyerId?" → "is this user the admin of :foyerId?" — three small, composable
middleware functions cover it with no framework ceremony. Express is the most common, best
documented choice for this shape of API and keeps the dependency surface small.

**Alternatives considered**: NestJS (built-in DI, guards, decorators) — rejected for now as
more structure than three middleware functions need; revisit only if the app grows enough
modules that NestJS's module system starts paying for itself. Fastify — comparable to
Express, no concrete advantage for this feature's needs.

## ORM / migrations

**Decision**: Prisma with PostgreSQL.

**Rationale**: The data model (User, Foyer, FoyerMembership, Invitation) is small but has
real relational constraints (unique membership pairs, one-admin-per-foyer invariant,
pending-invitation-per-email-per-foyer dedup) that benefit from a typed schema and a tracked
migration history — valuable groundwork since every later feature (transactions, recurring
rules) will add to the same schema.

**Alternatives considered**: Drizzle — lighter-weight and more SQL-like, a reasonable
alternative, but Prisma's migration tooling is more turnkey for a solo developer. Raw
`pg` queries — rejected; this is relational CRUD with real constraints, not a few throwaway
queries.

## Authentication

**Decision**: Email + password accounts, bcrypt-hashed passwords, server-side sessions
stored in PostgreSQL (a `sessions` table), delivered to the browser as a signed, httpOnly
cookie.

**Rationale**: Nothing in the spec or constitution calls for SSO/OAuth; email + password is
the simplest mechanism that supports both sign-up paths required by the spec (direct sign-up
for User Story 1, and account creation during invitation acceptance for User Story 3).
Server-side sessions avoid the revocation and client-storage complexity of JWTs, and a
sessions table avoids standing up Redis before there is any scale reason to.

**Alternatives considered**: JWT bearer tokens — rejected; revoking a session (e.g. after
leaving a foyer... though session revocation isn't foyer-specific, just generally harder to
reason about safely) adds complexity with no benefit at this scale. OAuth/SSO providers —
rejected as unrequested scope for a family app.

## Invitation delivery

**Decision**: A minimal `EmailSender` interface (`sendInvitationEmail(to, foyerName,
acceptUrl)`) with one implementation using `nodemailer` over SMTP, configured entirely via
environment variables (host/port/credentials).

**Rationale**: Keeps the invitation flow decoupled from any specific transactional-email
vendor; whichever provider is chosen operationally (or a personal SMTP relay during
development) just needs SMTP credentials, no code change.

**Alternatives considered**: A specific vendor SDK (e.g. Resend, Postmark) — rejected for now
to avoid locking in a vendor before one is actually chosen/paid for; can become a second
`EmailSender` implementation later without touching call sites. A background job
queue for sending — rejected as premature; household-scale invitation volume does not need
async processing yet.

## Invitation token

**Decision**: A 32-byte cryptographically random token (`crypto.randomBytes(32)`, base64url
encoded) is generated per invitation, stored **hashed** (SHA-256) in the `Invitation` row,
and embedded in the accept URL sent by email. Lookup by token hashes the incoming value and
compares.

**Rationale**: Must be both unguessable and revocable (FR-010: admin can cancel), which rules
out a self-contained signed token (e.g. a bare JWT) — a JWT remains "valid" per its own
signature even after the issuing row is deleted/cancelled unless a server-side revocation
list is kept anyway, at which point the extra signing step buys nothing. Hashing the stored
token follows the same pattern as password-reset tokens: a leaked database dump doesn't hand
out usable invitation links.

**Alternatives considered**: Short numeric codes — easier to brute-force, rejected. Raw JWT
— rejected for the revocation reason above.

## Frontend styling approach

**Decision**: Tailwind CSS, with a project-level config that encodes docs/DESIGN.md's color palette,
spacing scale (4px multiples), and border-radius tokens directly as Tailwind theme values.

**Rationale**: docs/DESIGN.md specifies a closed set of colors, spacing steps, and radii; encoding
them once in `tailwind.config.ts` and consuming them as utility classes keeps every component
visually consistent with the design system without hand-rolling a CSS-in-JS token system.

**Alternatives considered**: Plain CSS Modules — more boilerplate to keep docs/DESIGN.md's tokens in
sync across many small components; a full component library (e.g. MUI, Chakra) — rejected,
their default look actively conflicts with docs/DESIGN.md's bespoke, sober fintech aesthetic and would
need extensive overriding.

## Testing

**Decision**: Vitest everywhere (backend and frontend), with Supertest for backend HTTP
contract tests and React Testing Library for frontend component tests.

**Rationale**: One test runner and config style across both projects; Vitest's native ESM/TS
support matches the Vite-based frontend and avoids a second Jest config just for the backend.

**Alternatives considered**: Jest — functionally similar; no reason to run two different
test runners across the two projects. Playwright E2E — deferred; not needed to validate this
feature's acceptance scenarios, which are all reachable via contract + integration tests
against the API plus component tests on the frontend.
