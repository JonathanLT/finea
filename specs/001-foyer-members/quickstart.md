# Quickstart: Foyer & Members

Validates the feature end-to-end against the acceptance scenarios in
[spec.md](./spec.md). Endpoint shapes are in [contracts/api.yaml](./contracts/api.yaml);
entities and constraints are in [data-model.md](./data-model.md).

## Prerequisites

- Node.js 22 LTS, PostgreSQL running locally (or reachable via `DATABASE_URL`).
- Backend `.env`: `DATABASE_URL`, `SESSION_SECRET`, SMTP settings for `EmailSender`
  (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) — for local runs, point these at a
  catch-all dev SMTP server (e.g. Mailpit/Mailhog) so invitation emails are inspectable
  without sending anything real.

## Setup

```bash
cd backend && npm install && npx prisma migrate dev
cd ../frontend && npm install
```

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Validation scenarios

Each scenario maps to an acceptance scenario in spec.md. Run them via the UI, or via `curl`
against the API directly using the endpoints in contracts/api.yaml.

### 1. Create a foyer (User Story 1)

1. Sign up a new account (`POST /api/auth/signup`).
2. Create a foyer named "Dupont" (`POST /api/foyers`).
3. **Expect**: the response's `myRole` is `admin`; `GET /api/foyers/:id/members` returns
   exactly one member — the creator, role `admin`.

### 2. Admin invites, and only the admin can (User Story 2)

1. As the foyer's admin, invite `conjoint@example.com`
   (`POST /api/foyers/:id/invitations`).
2. **Expect**: `201`, and the dev SMTP inbox receives an email with an accept link.
3. Invite the same email again. **Expect**: no second invitation row is created (verify via
   the invitations the admin can see, or by accepting the link and confirming only one
   acceptance is possible).
4. Sign up a second account, accept the above invitation so it becomes a regular member of
   "Dupont", then — as that regular member — attempt to invite a third email.
   **Expect**: `403`.
5. As the admin, cancel a still-pending invitation (`DELETE
   /api/foyers/:id/invitations/:invitationId`). **Expect**: the accept link now returns
   `410` when visited.

### 3. Join via invitation, without losing other foyers (User Story 3)

1. Create a second foyer "Perso" as the same regular-member account from scenario 2's step 4
   (so that account now belongs to two foyers: "Dupont" as `member`, "Perso" as `admin`).
2. Have the "Dupont" admin invite that same account's email to a third foyer "Vacances".
3. Accept the "Vacances" invitation while already logged in.
   **Expect**: `GET /api/foyers` for that account now lists all three foyers — "Dupont"
   (member), "Perso" (admin), "Vacances" (member) — none removed.
4. Visit an expired invitation's accept link (or wait out a token you shortened for testing).
   **Expect**: `410`.

### 4. View members, switch foyers, leave, and delete (User Story 4)

1. As any member of "Dupont", `GET /api/foyers/:id/members` and confirm every member and
   their role is listed, with no omissions or duplicates.
2. Switch the active foyer in the UI (or just call `GET /api/foyers/:otherId/members`) and
   confirm it shows "Perso"'s own members, not "Dupont"'s.
3. As the regular member of "Dupont", leave it (`DELETE /api/foyers/:id/members/me`).
   **Expect**: `204`; they no longer appear in "Dupont"'s member list, but still appear in
   "Perso" and "Vacances".
4. As the "Dupont" admin, with no other members left, delete the foyer
   (`DELETE /api/foyers/:id`). **Expect**: `204`, and the foyer no longer appears in
   `GET /api/foyers` for anyone.
5. As the "Perso" admin, while another member still belongs to it, attempt to leave
   (`DELETE /api/foyers/:id/members/me`) and to delete (`DELETE /api/foyers/:id`) directly.
   **Expect**: both return `409`, explaining the admin role must be transferred first.
6. Transfer the admin role (`PATCH /api/foyers/:id/members/:userId/role`), then leave as the
   now-regular member. **Expect**: `204`, and the foyer keeps running with its new admin.

## Out of scope for this quickstart

Transactions, recurring rules, balances, and projections are separate features and are not
exercised here.
