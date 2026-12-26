---

description: "Task list for the Foyer & Members feature"
---

# Tasks: Foyer & Members

**Input**: Design documents from `/specs/001-foyer-members/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Tests**: Included. The constitution's Development Workflow & Quality Gates section
requires an automated test for any change touching foyer/member scoping (Principle III),
which this entire feature is.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P4) so each story
can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US4)
- File paths are exact; `Entity.field` citations point to data-model.md

## Path Conventions

Web app per plan.md: `backend/src/`, `backend/tests/`, `backend/prisma/` and `frontend/src/`,
`frontend/tests/`.

---

## Phase 1: Setup

**Purpose**: Project initialization for both sub-projects

- [X] T001 Create `backend/` and `frontend/` directory structure per plan.md's Project Structure
- [X] T002 [P] Initialize backend TypeScript project (`backend/package.json`, `backend/tsconfig.json`) with Express, Prisma, zod, bcrypt, nodemailer, express-session + connect-pg-simple
- [X] T003 [P] Initialize frontend TypeScript project (`frontend/package.json`, `frontend/tsconfig.json`) with Vite, React 19, React Router, Tailwind CSS
- [X] T004 [P] Configure ESLint + Prettier for backend in `backend/.eslintrc.cjs`, `backend/.prettierrc`
- [X] T005 [P] Configure ESLint + Prettier for frontend in `frontend/.eslintrc.cjs`, `frontend/.prettierrc`
- [X] T006 [P] Configure Vitest + Supertest for backend in `backend/vitest.config.ts`
- [X] T007 [P] Configure Vitest + React Testing Library for frontend in `frontend/vitest.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 Define Prisma schema in `backend/prisma/schema.prisma` for `User` (`User.email` required/unique/valid-email, `User.passwordHash` required and never exposed), `Foyer` (`Foyer.name` required, 1–100 chars), `FoyerMembership` (`FoyerMembership.userId`, `FoyerMembership.foyerId` both required references, unique together; `FoyerMembership.role` required enum `admin`/`member`), and `Invitation` (`Invitation.foyerId`, `Invitation.email`, `Invitation.invitedByUserId` required; `Invitation.tokenHash` required and unique; `Invitation.status` required enum `pending`/`accepted`/`expired`/`cancelled` defaulting to `pending`; `Invitation.expiresAt` required) — all per data-model.md; run the initial `prisma migrate dev`
- [X] T009 Implement signup/login/logout with bcrypt password hashing and PostgreSQL-backed sessions per research.md "Authentication" in `backend/src/modules/auth/auth.service.ts` and `backend/src/modules/auth/auth.routes.ts`, validating `User.email` and `User.passwordHash` per data-model.md (depends on T008)
- [X] T010 [P] Implement `requireAuth`, `requireFoyerMember`, `requireFoyerAdmin` middleware in `backend/src/middleware/requireAuth.ts`, `backend/src/middleware/requireFoyerMember.ts`, `backend/src/middleware/requireFoyerAdmin.ts` (depends on T009)
- [X] T011 [P] Implement `EmailSender` interface + nodemailer SMTP implementation per research.md "Invitation delivery" in `backend/src/lib/emailSender.ts`
- [X] T012 [P] Implement invitation token generation/hashing (32-byte random, SHA-256) per research.md "Invitation token", producing `Invitation.tokenHash` (data-model.md), in `backend/src/lib/invitationToken.ts`
- [X] T013 Wire the Express app (JSON body parsing, session middleware, centralized error handling, route mounting) in `backend/src/app.ts` and `backend/src/server.ts` (depends on T009, T010)
- [X] T014 [P] Set up the frontend app shell: React Router routes, base layout, and a Tailwind config encoding docs/DESIGN.md's color/spacing/radius tokens, in `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/tailwind.config.ts`
- [X] T015 [P] Implement the typed API client base (fetch wrapper sending the session cookie) in `frontend/src/services/apiClient.ts`

**Checkpoint**: Foundation ready — user story work can begin.

---

## Phase 3: User Story 1 - Create a foyer (Priority: P1) 🎯 MVP

**Goal**: A new user creates a foyer and becomes its first member and admin.

**Independent Test**: Sign up, create a foyer, verify the member list contains only the
creator, labeled admin.

### Tests for User Story 1

- [X] T016 [P] [US1] Contract test for `POST /api/foyers` and `GET /api/foyers` in `backend/tests/contract/foyers.create.test.ts`
- [X] T017 [P] [US1] Integration test: a new user creates a foyer and becomes its sole member and admin (spec US1 acceptance scenarios) in `backend/tests/integration/create-foyer.test.ts`

### Implementation for User Story 1

- [X] T018 [US1] Implement `createFoyer(userId, name)` in `backend/src/modules/foyers/foyers.service.ts`: insert `Foyer` and its first `FoyerMembership` with `role = admin` in one transaction, establishing the "exactly one admin per foyer" invariant (data-model.md) for `FoyerMembership.role`
- [X] T019 [US1] Implement `POST /api/foyers` and `GET /api/foyers` (zod-validated `Foyer.name`, 1–100 chars) in `backend/src/modules/foyers/foyers.routes.ts` (depends on T018)
- [X] T020 [P] [US1] Implement the foyer-creation page (name input, submit) in `frontend/src/pages/FoyerCreate.tsx`
- [X] T021 [P] [US1] Implement `foyersApi.create()` and `foyersApi.list()` in `frontend/src/services/foyersApi.ts`
- [X] T022 [US1] Wire the creation page's success path to enter the new foyer in `frontend/src/pages/FoyerCreate.tsx` (depends on T020, T021)

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - Admin manages foyer membership (Priority: P2)

**Goal**: The admin — and only the admin — can invite by email, remove a member, transfer the
admin role, or cancel a pending invitation.

**Independent Test**: As admin, invite/remove/change-role/cancel each succeed; as a non-admin
member, each of the same four actions is rejected.

### Tests for User Story 2

- [X] T023 [P] [US2] Contract test for `POST /api/foyers/{foyerId}/invitations` and `DELETE /api/foyers/{foyerId}/invitations/{invitationId}` in `backend/tests/contract/invitations.manage.test.ts`
- [X] T024 [P] [US2] Contract test for `DELETE /api/foyers/{foyerId}/members/{userId}` and `PATCH /api/foyers/{foyerId}/members/{userId}/role` in `backend/tests/contract/members.manage.test.ts`
- [X] T025 [P] [US2] Integration test: a non-admin member is rejected when attempting to invite, remove a member, change a role, or cancel an invitation (spec US2 scenario 5) in `backend/tests/integration/admin-only-enforcement.test.ts`

### Implementation for User Story 2

- [X] T026 [US2] Implement `createOrRefreshInvitation(foyerId, email, invitedByUserId)` in `backend/src/modules/invitations/invitations.service.ts`, populating `Invitation.foyerId`, `Invitation.email`, `Invitation.invitedByUserId`, `Invitation.tokenHash`, `Invitation.status`, `Invitation.expiresAt` (data-model.md); enforce at most one `pending` row per `(foyerId, email)` by refreshing the existing row instead of inserting a duplicate, and reject an email that already has a `FoyerMembership` on that foyer (depends on T012)
- [X] T027 [US2] Implement `POST /api/foyers/{foyerId}/invitations` (admin-only, sends email via `EmailSender`) and `DELETE /api/foyers/{foyerId}/invitations/{invitationId}` (admin-only, sets `Invitation.status` to `cancelled`) in `backend/src/modules/invitations/invitations.routes.ts` (depends on T026, T011, T010)
- [X] T028 [US2] Implement `removeMember(foyerId, userId)` and `transferAdminRole(foyerId, fromUserId, toUserId)` in `backend/src/modules/members/members.service.ts`: the transfer flips both `FoyerMembership.role` rows (old admin → `member`, target → `admin`) atomically per data-model.md, and rejects a caller targeting their own `userId`
- [X] T029 [US2] Implement `DELETE /api/foyers/{foyerId}/members/{userId}` and `PATCH /api/foyers/{foyerId}/members/{userId}/role` (both admin-only) in `backend/src/modules/members/members.routes.ts` (depends on T028, T010)
- [X] T030 [P] [US2] Implement `MemberRow` and `RoleBadge` components — role shown as a text label, never color-only (Constitution IV) — in `frontend/src/components/MemberRow.tsx`, `frontend/src/components/RoleBadge.tsx`
- [X] T031 [P] [US2] Implement the invite-by-email form and cancel-invitation action in `frontend/src/pages/MembersList.tsx`
- [X] T032 [US2] Implement the remove-member and transfer-admin-role actions, hidden/disabled for non-admins, in `frontend/src/pages/MembersList.tsx` (depends on T030, T031)

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Join a foyer via invitation (Priority: P3)

**Goal**: An invited person accepts and becomes a member, whether or not they already have an
account or already belong to other foyers.

**Independent Test**: Accept a pending invitation (with and without a prior account) and
confirm membership in any other foyer is unaffected; confirm an expired invitation is
rejected.

### Tests for User Story 3

- [X] T033 [P] [US3] Contract test for `GET /api/invitations/{token}` and `POST /api/invitations/{token}/accept` in `backend/tests/contract/invitations.accept.test.ts`
- [X] T034 [P] [US3] Integration test: a person with no account accepts an invitation and one is created, and a person already in other foyers accepts without losing them (spec US3 scenarios 1 and 3) in `backend/tests/integration/accept-invitation.test.ts`
- [X] T035 [P] [US3] Integration test: accepting an expired invitation is rejected (spec US3 scenario 2) in `backend/tests/integration/expired-invitation.test.ts`

### Implementation for User Story 3

- [X] T036 [US3] Implement `getInvitationByToken(token)` and `acceptInvitation(token, { password? })` in `backend/src/modules/invitations/invitations.service.ts`: reject when `Invitation.status` is not `pending` or `Invitation.expiresAt` has passed (data-model.md); when unauthenticated, create the `User` from `Invitation.email` and the supplied password (`User.email`, `User.passwordHash`, data-model.md) before adding the new `FoyerMembership` (depends on T026)
- [X] T037 [US3] Implement `GET /api/invitations/{token}` and `POST /api/invitations/{token}/accept` in `backend/src/modules/invitations/invitations.routes.ts` (depends on T036)
- [X] T038 [P] [US3] Implement the accept-invitation page (shows foyer name; password field only when unauthenticated) in `frontend/src/pages/AcceptInvitation.tsx`
- [X] T039 [P] [US3] Implement `invitationsApi.preview()` and `invitationsApi.accept()` in `frontend/src/services/foyersApi.ts`

**Checkpoint**: User Stories 1, 2, and 3 all work independently.

---

## Phase 6: User Story 4 - View members, switch foyers, and exit a foyer (Priority: P4)

**Goal**: Any member can see the member list and roles and switch between their foyers; a
non-admin can leave; a sole admin can delete; an admin with other members is blocked from
both until they transfer the role.

**Independent Test**: View a member list with roles; switch between two foyers; a non-admin
leaves without losing other memberships; a sole admin deletes the foyer; an admin with other
members is blocked from leaving or deleting directly.

### Tests for User Story 4

- [X] T040 [P] [US4] Contract test for `GET /api/foyers/{foyerId}/members`, `DELETE /api/foyers/{foyerId}/members/me`, and `DELETE /api/foyers/{foyerId}` in `backend/tests/contract/foyers.exit.test.ts`
- [X] T041 [P] [US4] Integration test: a non-admin leaves without affecting other foyers, and a sole admin deletes the foyer (spec US4 scenarios 3–4) in `backend/tests/integration/leave-and-delete.test.ts`
- [X] T042 [P] [US4] Integration test: an admin with other members is blocked from leaving or deleting directly (spec US4 scenario 5 / FR-012) in `backend/tests/integration/admin-exit-blocked.test.ts`

### Implementation for User Story 4

- [X] T043 [US4] Implement `listMembers(foyerId)` returning each `FoyerMembership.role` (data-model.md) in `backend/src/modules/members/members.service.ts` (depends on T010)
- [X] T044 [US4] Implement `GET /api/foyers/{foyerId}/members` (any member) in `backend/src/modules/members/members.routes.ts` (depends on T043)
- [X] T045 [US4] Implement `leaveFoyer(foyerId, userId)` — rejecting when the caller's `FoyerMembership.role` is `admin`, per the "admin row may not be deleted directly" rule (data-model.md) — and `deleteFoyer(foyerId, userId)`, allowed only when the admin is the sole remaining member, in `backend/src/modules/foyers/foyers.service.ts`
- [X] T046 [US4] Implement `DELETE /api/foyers/{foyerId}/members/me` and `DELETE /api/foyers/{foyerId}` in `backend/src/modules/foyers/foyers.routes.ts` (depends on T045)
- [X] T047 [P] [US4] Implement the foyer-switcher component (lists `GET /api/foyers`, switches active foyer context) in `frontend/src/pages/FoyerSwitcher.tsx`
- [X] T048 [P] [US4] Implement the delete-foyer confirmation dialog and leave-foyer action, surfacing the FR-012 explanation when blocked, in `frontend/src/components/ConfirmDeleteFoyerDialog.tsx`

**Checkpoint**: All four user stories work independently.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T049 [P] Check WCAG 2.2 AA contrast and keyboard navigation on `MembersList`, `AcceptInvitation`, and `FoyerSwitcher` per Constitution IV
- [X] T050 [P] Add request logging and consistent error-response formatting across all new routes in `backend/src/app.ts`
- [X] T051 Run every quickstart.md validation scenario end-to-end against a local dev environment
- [X] T052 [P] Document backend/frontend setup and run commands (per quickstart.md) in `README.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–6)**: All depend on Foundational completion; otherwise independent of each other (US2's invite flow and US3's accept flow share the `invitations.service.ts` file but touch different functions, so US3 can be implemented and tested with US2's invitation already created by a test fixture rather than by US2's own endpoint)
- **Polish (Phase 7)**: Depends on all four user stories being complete

### Within Each User Story

- Tests are written first and must fail before implementation
- Service functions before routes before UI
- Story complete and checkpointed before moving to the next priority

### Parallel Opportunities

- Setup tasks T002–T007 (marked [P]) can run in parallel once T001 is done
- Foundational tasks T010–T012, T014–T015 (marked [P]) can run in parallel once their own prerequisite (T008 or T009) is done
- Once Foundational is complete, US1–US4 test tasks can all be written in parallel across stories
- Within a story, [P] tasks touch different files and can be done in parallel

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "Contract test for POST /api/foyers and GET /api/foyers in backend/tests/contract/foyers.create.test.ts"
Task: "Integration test for foyer creation in backend/tests/integration/create-foyer.test.ts"

# Frontend scaffolding together (after backend endpoints exist):
Task: "Implement FoyerCreate page in frontend/src/pages/FoyerCreate.tsx"
Task: "Implement foyersApi.create()/list() in frontend/src/services/foyersApi.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (blocks everything)
3. Phase 3: User Story 1
4. **STOP and VALIDATE**: a user can create a foyer and see themselves as its admin
5. Demo if ready — note that without US2, no one else can yet join

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. + US1 → create a foyer (MVP)
3. + US2 → admin can grow the foyer via invitations
4. + US3 → invited people can actually join
5. + US4 → full visibility, multi-foyer switching, and clean exits
6. + Polish → accessibility check, logging, quickstart validation

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task
- [Story] labels trace each task back to its spec.md user story
- Every constrained field in data-model.md (`User.email`, `User.passwordHash`, `Foyer.name`,
  `FoyerMembership.userId`/`foyerId`/`role`, `Invitation.foyerId`/`email`/
  `invitedByUserId`/`tokenHash`/`status`/`expiresAt`) is cited in at least one task above
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
