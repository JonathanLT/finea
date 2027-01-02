# Feature Specification: Foyer & Members

**Feature Branch**: `N/A (no git repository)`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Foyer & members - Create a household (foyer), invite/join members, shared-budget membership — the foundational entity everything else depends on."

## Clarifications

### Session 2026-12-23

- Q: How should an invited person be identified, and do they need an existing Finéa account before they can be invited? → A: Invite by email address; the invitee does not need an account yet — accepting the invitation creates their account as part of joining the foyer.
- Q: When someone who already belongs to one foyer accepts an invitation to a different foyer, what should happen to their current membership? → A: A person can belong to several foyers at the same time and switch between them; accepting a new invitation never removes an existing foyer membership. Each foyer always has exactly one admin: if a foyer has only one member, that member is its admin; if it has several members, the creator starts as admin and can reassign the admin role and change other members' roles.
- Q: Can a member remove another member from the foyer, or can members only leave voluntarily on their own? → A: Only the admin can remove other members, invite new members, or change another member's role; the admin cannot change their own role directly.
- Q: Can the member who sent a pending invitation (or another member) cancel it before it's accepted? → A: Only the admin can cancel a pending invitation or otherwise manage the member list.
- Q: If a foyer's admin wants to leave while other members still remain, what must happen to the admin role? → A: The admin cannot simply leave; their only way out is to delete the foyer entirely, and a foyer can only be deleted once it has no other members. To step down earlier, the admin must first transfer the admin role to another member, becoming a regular member who can then leave normally.

### Session 2026-12-23 (revision)

- Q: When an admin promotes another member to admin, does the promoting admin keep their own admin role, and can a foyer have more than one admin at once? → A: Yes — promoting a member to admin never demotes the promoter, a foyer may have several admins simultaneously, and a foyer may never be left with members but no admin at all. An admin who is the foyer's only admin may leave normally once at least one other admin exists; while they remain the sole admin, they must promote someone else first (or delete the foyer if they are also its sole member).

### Session 2026-12-25

- Q: How does an admin know which invitations are pending, and what can they do about one that never
  arrived? → A: The members page lists them, to admins only, with their expiry date. An admin can
  send one again (new link, the previous one stops working) or withdraw it. An invitation whose
  email could not leave stays in the list, so that it can be sent again.
- Q: Where does someone who followed a link while signed out land after signing in? → A: On the page
  that the link leads to, not on the home page.

### Session 2026-12-25

- Q: Can the invitation be sent from the email of the person who invites? → A: Its subject names them by their email ("<email> vous invite à participer au foyer <name>") and replies go to them; the sending address stays Finéa's, since mail providers refuse an address the sending server may not use.

### Session 2026-12-30

- Q: Que change la spec 045 ? → A: Un membre administre au plus 5 foyers. Il demande au plus 10 envois d'invitation par
  24 heures, et une même adresse en reçoit au plus 3, tous foyers confondus.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a foyer (Priority: P1)

A new user who wants to start tracking a shared budget creates a foyer (household). They
become the foyer's first member and its admin automatically, with nothing shared yet, ready
to start recording transactions.

**Why this priority**: The foyer is the entity every other piece of Finéa data (transaction,
recurring rule, balance) is scoped to. Nothing else can exist without it.

**Independent Test**: Can be fully tested by having a new user create a foyer and verifying
they are listed as its sole member and admin immediately afterward, with no other feature
required.

**Acceptance Scenarios**:

1. **Given** a user with no foyer, **When** they create a new foyer with a name, **Then** the
   foyer exists, the user is its first member, and the user is its admin.
2. **Given** a user who just created a foyer, **When** they view their foyer's member list,
   **Then** they see only themselves, labeled as admin.

---

### User Story 2 - Admin manages foyer membership (Priority: P2)

The admin of a foyer invites another person to join by email, removes a member who should no
longer have access, changes another member's role (including transferring the admin role
itself), or cancels a pending invitation that is no longer wanted. No one but the admin can
perform these actions.

**Why this priority**: A foyer is only useful as a shared budget once more than one person can
join it, and someone needs clear authority to manage who belongs and who doesn't; invitations
are the sole path to adding members (per product principle).

**Independent Test**: Can be fully tested by having an admin send an invitation, remove a
member, change a role, and cancel an invitation, and separately verifying a non-admin member
is rejected when attempting any of those same actions.

**Acceptance Scenarios**:

1. **Given** an admin of a foyer, **When** they invite a person by email who is not yet a
   member, **Then** a pending invitation tied to that foyer is created and that person does
   not need an existing account to receive it.
2. **Given** a pending invitation already exists for a person on a foyer, **When** the admin
   invites that same person again, **Then** the system reuses or refreshes the existing
   pending invitation rather than creating a duplicate.
3. **Given** a foyer with an admin and at least one other member, **When** the admin removes
   that member, **Then** the member loses access to the foyer immediately.
4. **Given** a foyer with an admin and at least one other member, **When** the admin promotes
   that member to admin, **Then** that member becomes an additional admin and the promoting
   admin keeps their own admin role, so the foyer may now have more than one admin.
5. **Given** a non-admin member of a foyer, **When** they attempt to invite someone, remove a
   member, change a role, or cancel an invitation, **Then** the system rejects the attempt.
6. **Given** a pending invitation, **When** the admin cancels it before it is accepted,
   **Then** the invitation is no longer valid and cannot be accepted.

---

### User Story 3 - Join a foyer via invitation (Priority: P3)

A person who received an invitation by email accepts it and becomes a member of the foyer,
gaining access to its shared budget — even if they already belong to one or more other
foyers, and even if they don't yet have a Finéa account.

**Why this priority**: Completes the invite loop started in User Story 2; without acceptance,
invitations never translate into an actual shared household.

**Independent Test**: Can be fully tested by accepting a previously created pending invitation
and verifying the person now appears in the foyer's member list and can see its shared data,
without affecting any foyer they already belonged to.

**Acceptance Scenarios**:

1. **Given** a pending invitation addressed to a person by email, **When** that person accepts
   it — creating a Finéa account first if they don't already have one — **Then** they become a
   regular member of the foyer and the invitation is marked as used.
2. **Given** an invitation that has expired, **When** the invited person tries to accept it,
   **Then** the system rejects the attempt and explains the invitation is no longer valid.
3. **Given** a person who already belongs to one or more foyers, **When** they accept an
   invitation to a new foyer, **Then** they become a member of the new foyer while keeping
   their membership in every foyer they already belonged to.

---

### User Story 4 - View members, switch foyers, and exit a foyer (Priority: P4)

A member views who else shares a given foyer and which of them is the admin, switches which
of their foyers they are currently viewing, and exits a foyer — either by leaving (if they are
a regular member) or by deleting it (if they are its sole remaining member and admin).

**Why this priority**: Useful for transparency, navigating multiple households, and correcting
membership mistakes, but the foyer remains usable without it, so it is lower priority than
creation and invitation.

**Independent Test**: Can be fully tested by having a member open the member list, switch
between two foyers they belong to, and separately by having a regular member leave a foyer or
a sole admin delete one, verifying access is removed accordingly.

**Acceptance Scenarios**:

1. **Given** a foyer with multiple members, **When** any member views the member list,
   **Then** they see every current member of that foyer and can tell who the admin is.
2. **Given** a person who belongs to more than one foyer, **When** they switch to a different
   one of their foyers, **Then** they see that foyer's own members and shared budget data.
3. **Given** a non-admin member of a foyer, **When** they choose to leave, **Then** they are
   removed from that foyer's member list and lose access to its shared data, while keeping
   their membership in any other foyer.
4. **Given** an admin who is the sole remaining member of a foyer, **When** they delete the
   foyer, **Then** the foyer and all of its data are permanently removed.
5. **Given** an admin who is the only admin of a foyer that still has other members, **When**
   they attempt to leave or delete the foyer directly, **Then** the system rejects the attempt
   and explains they must promote another member to admin first.
6. **Given** a foyer with more than one admin, **When** one of those admins leaves, **Then**
   they are removed normally and the foyer keeps its remaining admin(s).

---

### Edge Cases

- What happens when an invitation is sent to someone who already belongs to the foyer?
- What happens when an invited person tries to accept an invitation after it has expired?
- What happens when the admin sends the same invitation to the same person twice in quick
  succession?
- What happens when a non-admin member attempts an admin-only action (invite, remove a member,
  change a role, or cancel an invitation)?
- What happens when a foyer's only admin tries to leave or delete it directly while other
  members still remain, instead of promoting another member to admin first?
- What happens when a foyer has more than one admin and one of them leaves or is removed?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow a user to create a new foyer by providing a name, and MUST
  make that user the foyer's first member and admin automatically.
- **FR-002**: System MUST allow a foyer's admin — and only the admin — to invite another
  person to join that foyer by email address.
- **FR-003**: System MUST allow an invited person to accept a pending invitation and become a
  regular member of the corresponding foyer, creating a Finéa account first if they do not
  already have one.
- **FR-004**: System MUST expire a pending invitation after 7 days and reject any attempt to
  accept an expired invitation.
- **FR-005**: System MUST display, to any member of a foyer, the complete list of that
  foyer's current members along with each member's role (admin or regular member).
- **FR-006**: System MUST allow a non-admin member to leave a foyer they belong to at any
  time, without affecting their membership in any other foyer.
- **FR-007**: System MUST prevent anyone who is not a member of a foyer from viewing or
  modifying that foyer's shared budget data.
- **FR-008**: System MUST allow a person to belong to multiple foyers simultaneously;
  accepting a new invitation MUST add that membership without removing any existing foyer
  membership, and members MUST be able to switch which of their foyers they are currently
  viewing.
- **FR-009**: Each foyer MUST have at least one admin at all times and MAY have more than
  one; its creator is its first admin, and further admins are added only by promotion
  (FR-010), never by removing an existing admin's role. If a foyer has exactly one member,
  that member MUST always be its admin.
- **FR-010**: Only a foyer's admin(s) MUST be able to remove another member, cancel a pending
  invitation, or promote another member to admin; promoting a member to admin MUST NOT
  remove the promoting admin's own admin role; an admin MUST NOT be able to change their own
  role directly.
- **FR-011**: System MUST allow a foyer's admin to delete the foyer only once they are its
  sole remaining member; deletion MUST permanently remove the foyer and all of its data.
- **FR-012**: System MUST prevent any foyer from ending up with members but no admin. An
  admin who is not the foyer's only admin MAY leave it normally; an admin who is its only
  admin MUST promote another member to admin before leaving, or — if they are also its sole
  remaining member — delete the foyer instead of leaving.

### Key Entities

- **Foyer**: A household that shares one budget. Has a name, a creation date, one or more
  admins at all times (never zero while it has any members), and a list of members. All
  transactions, recurring rules, and balances recorded by the application belong to exactly
  one foyer. A foyer can be permanently deleted by an admin once it has no other members.
- **Member**: The link between a person and a foyer they belong to. A person may hold this
  link to more than one foyer at the same time, and each link carries its own role (admin or
  regular member) — the same person can be admin of one foyer while being a regular member of
  another.
- **Invitation**: A pending request for a specific person, identified by email address, to
  join a specific foyer, created by that foyer's admin. The invited person does not need an
  existing account to receive it. Has a status (pending, accepted, or expired) and an
  expiration point.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can create a foyer and see themselves listed as its member and admin
  in under 1 minute.
- **SC-002**: An invited person — with or without an existing account — can go from receiving
  an invitation to being an active, visible member of the foyer in under 2 minutes of active
  effort.
- **SC-003**: Members can see the complete, accurate list of everyone sharing their foyer, and
  each person's role, in a single screen, with zero omissions, duplicates, or incorrect role
  labels.
- **SC-004**: Zero recorded instances of a person viewing or modifying shared budget data for
  a foyer they are not a member of, even when they belong to other foyers.
- **SC-005**: A foyer's only admin who tries to leave or delete it while other members remain
  is clearly told they must promote another member to admin first, with zero data loss
  resulting from the attempt, and no foyer is ever observed with members but no admin.
- **SC-006**: A person belonging to multiple foyers can switch between them and see the
  correct foyer's data every time, with zero mix-ups between foyers.

## Assumptions

- Invitations are the only way to add a member to a foyer; there is no separate "join by
  public code" or "join by request" mechanism (per Finea.md: "Un membre peut inviter d'autres
  personnes à rejoindre le foyer").
- A 7-day invitation expiration is a reasonable default matching common household/shared-app
  conventions; the exact duration is a configuration detail, not a scope-defining decision.
- Leaving a foyer when other members remain does not delete any shared financial history for
  the foyer; only the leaving (non-admin) member's own access is revoked.
- A person who accepts an invitation without an existing Finéa account creates that account as
  part of the acceptance flow; the exact signup fields collected are a planning-level detail,
  not a scope-defining decision here.
