# Implementation Plan: Foyer & Members

**Branch**: `001-foyer-members` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-foyer-members/spec.md`

## Summary

Let a user create a foyer (household) and become its admin, invite people by email to join
it (no account required up front), accept invitations into one or more foyers at once, and
manage membership — view members and roles, remove a member, transfer the admin role, cancel
a pending invitation, leave a foyer (non-admin), or delete a foyer (admin, only once they are
its sole member). Built as a separate Express/TypeScript API backed by PostgreSQL, with a
separate React/Vite frontend, per the chosen stack.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 22 LTS (backend); TypeScript 5.x with React
19 (frontend)

**Primary Dependencies**: Express 4 + zod (validation) + Prisma (ORM/migrations) on the
backend; React 19 + Vite + React Router + Tailwind CSS on the frontend; nodemailer for
outbound invitation email

**Storage**: PostgreSQL (relational; foyer/membership/invitation relationships and
uniqueness constraints map directly to tables and indexes)

**Testing**: Vitest + Supertest for backend contract/integration/unit tests; Vitest + React
Testing Library for frontend component tests

**Target Platform**: Web (responsive desktop/tablet/mobile browser, per docs/DESIGN.md §11); no
native mobile app in this feature

**Project Type**: Web application (separate backend API + frontend SPA)

**Performance Goals**: Foyer/membership/invitation API endpoints respond in <300ms p95 at
household scale (light, non-high-traffic load)

**Constraints**: Every request MUST be authorized against the caller's foyer membership and
role (Constitution III) before touching foyer data; invitation tokens MUST be unguessable and
revocable (not self-contained/unrevokable like a bare signed JWT); new UI MUST meet WCAG 2.2
AA (Constitution IV)

**Scale/Scope**: Household scale — a handful of members per foyer, a person belonging to at
most a handful of foyers; no pagination/sharding needed at this stage

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applicability | Assessment |
|---|---|---|
| I. Financial Accuracy & Data Integrity | N/A for this feature | No monetary fields or calculations are introduced by Foyer/Member/Invitation; deferred to the transactions feature. |
| II. Real vs. Projected Data Separation | N/A for this feature | No transactions or projections are touched here. |
| III. Household & Member Data Model Integrity | Directly implements this principle | Every foyer-scoped request MUST pass through an authorization check (membership, then role where admin-only); joining is only possible via an admin-issued invitation (FR-002/003). |
| IV. Accessibility & Inclusive Communication | Applies to all new UI | Member list, invite form, role badges, and leave/delete confirmations MUST meet WCAG 2.2 AA and label roles with text, not color alone; verified at the task level before each UI piece is done. |
| V. Simplicity & Editorial Restraint | Applies to all new UI | Foyer/member management is the "Membres du foyer" section already named in docs/DESIGN.md §8.2; built with docs/DESIGN.md's existing card/button components, no new decorative patterns. |

**Result (pre-design)**: PASS — no violations.

**Post-design re-check**: data-model.md and contracts/api.yaml were reviewed against the
same table after Phase 1. No new violations: authorization (membership, then admin role) is
enforced per-endpoint in contracts/api.yaml exactly as Principle III requires, no monetary
fields were introduced, and no new UI pattern beyond docs/DESIGN.md's existing components was
proposed. Complexity Tracking table below is intentionally empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-foyer-members/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma          # User, Foyer, FoyerMembership, Invitation
├── src/
│   ├── modules/
│   │   ├── auth/               # signup, login, logout, session handling
│   │   ├── foyers/              # create foyer, list my foyers, delete foyer
│   │   ├── members/             # list members, remove member, change role, leave
│   │   └── invitations/         # create, cancel, fetch-by-token, accept
│   ├── middleware/
│   │   ├── requireAuth.ts
│   │   ├── requireFoyerMember.ts
│   │   └── requireFoyerAdmin.ts
│   ├── lib/
│   │   ├── emailSender.ts       # EmailSender interface + nodemailer implementation
│   │   └── invitationToken.ts   # token generation/hashing/expiry
│   └── app.ts / server.ts
└── tests/
    ├── contract/                # one test file per endpoint in contracts/api.yaml
    ├── integration/             # invite→accept, admin-only enforcement, multi-foyer switch
    └── unit/                    # role transfer logic, token expiry logic

frontend/
├── src/
│   ├── pages/
│   │   ├── FoyerCreate.tsx
│   │   ├── FoyerSwitcher.tsx
│   │   ├── MembersList.tsx
│   │   └── AcceptInvitation.tsx
│   ├── components/
│   │   ├── MemberRow.tsx
│   │   ├── RoleBadge.tsx
│   │   └── ConfirmDeleteFoyerDialog.tsx
│   ├── services/
│   │   └── foyersApi.ts         # typed client for contracts/api.yaml endpoints
│   └── styles/
│       └── tailwind.config.ts   # docs/DESIGN.md color/spacing/radius tokens
└── tests/
    └── unit/                    # component tests
```

**Structure Decision**: Web application (separate API + frontend), per the chosen stack:
`backend/` is the Express + TypeScript + Prisma API; `frontend/` is the React + Vite +
TypeScript SPA. Chosen over a unified full-stack framework so the API can later serve an
additional client without restructuring.

## Complexity Tracking

> No Constitution Check violations were found; this table is intentionally empty.
