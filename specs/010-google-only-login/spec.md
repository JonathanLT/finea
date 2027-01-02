# Feature Specification: Google-Only Sign-In

**Feature Branch**: `010-google-only-login`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Passe la connexion sur Google uniquement"

## Clarifications

### Session 2026-12-24

- Q: Should the system recognize a returning Google sign-in by Google's permanent account identifier, with email used only to find/create the matching household account, or should it keep relying on the email address alone, the way password sign-in does today? → A: Match by Google's permanent account identifier; email is stored for display/invitation matching but alone is never sufficient to grant access to an already-linked account.
- Q: For a pre-existing, password-era account whose owner can't sign in with any Google account sharing that same email, what should happen instead of a silent, permanent lock-out? → A: No in-app recovery path — before shipping, confirm directly with existing account holders that they can sign in with a Google account sharing their stored email.

### Session 2026-12-25

- Q: Two people share a computer. How does the second one sign in, when Google silently signs the first one in again? → A: Finéa always asks Google to show the account chooser (`prompt=select_account`). A sign-in lasts 30 days, so the extra click is rare.
- Q: The invited person opens the link where someone else is signed in, often whoever invited them. What can they do? → A: The page says which account is open on the device and offers, beside joining with it, to use another Google account; theirs then replaces it on this device.

### Session 2026-12-30

- Q: Que change la spec 045 ? → A: Une première connexion ne crée un compte que pour une personne invitée, ou dont
  l'adresse est autorisée par le réglage de l'installation. Un compte existant se connecte toujours.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in with Google (Priority: P1)

A person on the login screen signs in with their Google account instead of an email and
password, and lands on their household's dashboard.

**Why this priority**: This is the whole feature. Without it, nobody can get into the app
once email/password sign-in is removed.

**Independent Test**: From the login screen, choose "Sign in with Google", approve the
Google prompt, and land signed in on the dashboard.

**Acceptance Scenarios**:

1. **Given** the login screen, **When** a person chooses "Sign in with Google" and approves
   access with a Google account whose email matches an existing account, **Then** they are
   signed in to that account.
2. **Given** the login screen, **When** a person chooses "Sign in with Google" with a Google
   account whose email matches no existing account, **Then** a new account is created for
   that email and they are signed in to it.
3. **Given** a person is mid-way through the Google sign-in prompt, **When** they cancel or
   deny access, **Then** they are returned to the login screen, signed out, with a clear
   message and no account change.

---

### User Story 2 - Accept a household invitation via Google (Priority: P2)

A person invited to a household opens their invitation link and joins by signing in with
Google, without ever setting a password.

**Why this priority**: Invitations are the other entry point into the app; they must keep
working once password sign-in disappears.

**Independent Test**: Open a pending invitation link while signed out, sign in with Google
using the invited email address, and confirm membership in the household.

**Acceptance Scenarios**:

1. **Given** a pending invitation to an email address, **When** the invited person signs in
   with a Google account matching that exact email, **Then** they are added to the household
   and the invitation is marked accepted.
2. **Given** a pending invitation to an email address, **When** someone signs in with a
   Google account whose email does not match the invited address, **Then** they are not added
   to the household and are told to use the invited email instead.
3. **Given** an invitation link, **When** the person already has an account and is already
   signed in with the matching Google-linked email, **Then** accepting the invitation adds
   their existing account to the household without asking them to sign in again.

---

### User Story 3 - Existing account holder loses password sign-in (Priority: P3)

A person who created their account with an email and password before this change can still
get into their account after it ships, now only through Google.

**Why this priority**: Protects people who already use the app from being locked out; lower
priority than the two flows above because it is a one-time transition concern rather than
ongoing behavior.

**Independent Test**: Using a pre-existing account's email, sign in with a Google account
sharing that same email address and confirm access to the same household data as before.

**Acceptance Scenarios**:

1. **Given** an account created with a password before this change, **When** its owner signs
   in with a Google account whose email matches that account's email, **Then** they reach the
   same account and household data as before, with no password ever requested again.
2. **Given** an account created with a password before this change, **When** its owner tries
   to sign in with the old email/password form, **Then** the form no longer exists and they
   are guided to the Google sign-in button instead.

---

### Edge Cases

- What happens when the Google account's email is unverified on Google's side? Sign-in is
  refused with a message to verify the email with Google first.
- What happens when a signed-in session's Google access is later revoked by the person (e.g.,
  from their Google account settings)? The existing app session continues until it expires or
  the person signs out; the next sign-in attempt requires reauthorizing with Google.
- What happens if someone tries to reach the removed `/signup`, `/forgot-password`, or
  `/reset-password` screens or endpoints directly? They receive a clear "no longer available"
  response or are redirected to the Google sign-in screen.
- What happens when two people somehow end up with Google accounts sharing the same email
  (not possible under normal Google account rules)? Out of scope — Google guarantees email
  uniqueness per verified account.
- What happens if a pre-existing account's email address is abandoned and later reused by a
  different person who then verifies it on their own Google account, before the original
  owner ever links their Google account? The one-time email bridge in FR-005a would link that
  unlinked account to the new person's Google account. This mirrors the same residual risk
  any email-based account-recovery mechanism accepts, is bounded to the window before the
  original owner's first post-launch sign-in, and is accepted as a known limitation rather
  than mitigated further.
- What happens to a pre-existing account whose owner has no Google account sharing its
  stored email at all? There is no in-app recovery path; this is resolved operationally
  before launch (see Assumptions), not by a feature in this spec.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The login screen MUST offer "Sign in with Google" as the only way to sign in;
  the email/password login form MUST be removed.
- **FR-002**: The system MUST NOT offer self-service account creation with an email and
  password; the `/signup` form and endpoint MUST be removed.
- **FR-003**: The system MUST NOT offer "forgot password" or "reset password" screens or
  endpoints; both MUST be removed along with any password-reset email sending.
- **FR-004**: When a person completes Google sign-in with a Google account already linked to
  an account in the system, the system MUST sign them into that linked account, regardless of
  whether the email address on either side has since changed.
- **FR-005**: When a person completes Google sign-in with a Google account that is not linked
  to any account, and whose verified email matches no existing account, the system MUST
  create a new account, link it to that Google account, and sign them into it.
- **FR-005a**: When a person completes Google sign-in with a Google account that is not yet
  linked to any account, but whose verified email matches an existing account created before
  this change (i.e., one with no Google account linked yet), the system MUST link that Google
  account to the existing one (one time only) and sign them into it, rather than creating a
  duplicate account.
- **FR-006**: The system MUST verify, as part of completing Google sign-in, that Google has
  confirmed ownership of the email address before trusting it for the one-time linking in
  FR-005a or for creating a new account in FR-005.
- **FR-007**: The household invitation acceptance flow MUST no longer collect or require a
  password; accepting an invitation while signed out MUST route through Google sign-in using
  the invited email.
- **FR-008**: If a Google sign-in's email does not match a pending invitation's invited
  email, the system MUST refuse to add that person to the household and MUST tell them which
  email the invitation expects.
- **FR-009**: Accounts created before this change, which hold a password, MUST remain
  reachable after this change by signing in once with a Google account sharing the same
  email, which links that Google account to it per FR-005a — with no password ever required
  again.
- **FR-010**: The system MUST stop accepting passwords as a credential for sign-in, account
  creation, or invitation acceptance; stored password data on existing accounts is not
  actively used by any remaining flow after this change.
- **FR-011**: If Google sign-in is cancelled, denied, or fails, the system MUST return the
  person to the login screen signed out, with a message explaining that sign-in did not
  complete, and MUST NOT create or modify any account.
- **FR-012**: Session behavior after a successful Google sign-in (what the person can do,
  how long the session lasts, how sign-out works) MUST remain the same as it was after a
  successful password sign-in today.

### Key Entities

- **Account**: A person's identity in the system. After this change, an account is reached
  only via Google sign-in, matched primarily by a stored, permanent Google account
  identifier; the account's email address remains its display identity and is used only
  once, as a one-time bridge, to link a pre-existing account to the Google account that
  first signs in with a matching verified email (FR-005a). It no longer has an active
  password-based path in, whether or not a password hash remains stored on it.
- **Invitation**: A pending offer of household membership tied to one invited email address.
  Accepting it now happens by Google sign-in with that exact email, rather than by setting a
  password.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can go from the login screen to a signed-in dashboard using only
  Google sign-in, with zero password fields shown anywhere in the flow.
- **SC-002**: Every account holder confirmed, before launch, to control a Google account
  sharing their stored email remains able to reach their account afterward with no support
  request needed solely to regain access.
- **SC-003**: No screen or API response anywhere in the product asks a person to type, set,
  confirm, or reset a password.
- **SC-004**: A person invited to a household can accept the invitation and reach the
  household's dashboard without ever being shown a password field.
- **SC-005**: Denying or cancelling the Google sign-in prompt returns a person to the login
  screen within the same time a failed password attempt does today, with no account left
  half-created.

## Assumptions

- This feature replaces the sign-in and account-creation *mechanism* only; it does not change
  who is allowed to create an account. Since `/signup` is open today (no invitation required
  for the first account on a household), a first-time Google sign-in continues to
  self-provision a new account the same way, just without a password.
- Any Google account can be used — there is no restriction to a specific Google Workspace
  domain, since this is a household budgeting app used by individuals, not an organization.
- Existing accounts are linked to a Google sign-in automatically, as a one-time bridge keyed
  on exact email address (FR-005a); no manual account-linking step or admin action is
  required for the transition itself.
- There is no in-app recovery path for a pre-existing account whose owner cannot sign in with
  any Google account sharing its stored email. Because this app has no meaningful base of
  existing users yet, this is resolved operationally: existing account holders are confirmed,
  before launch, to be able to sign in with a matching Google account, rather than by building
  a recovery flow.
- Stored password hashes on pre-existing accounts are left in place (not actively deleted) by
  this feature, since no remaining flow reads them; their removal, if desired, is a separate
  data-cleanup concern.
- Session cookies, session duration, and sign-out behavior are unchanged; only how a session
  is established changes.
- Rate limiting that today applies to login/signup by IP and by email is expected to carry
  over to the Google sign-in endpoint in the same spirit (protecting against abuse), though
  the exact mechanism is an implementation detail for the planning phase.
