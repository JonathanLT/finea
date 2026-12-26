# Feature Specification: Password Reset

**Feature Branch**: `006-password-reset`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Add password reset end to end: a « Mot de passe oublié ? » link
on the login screen, a page to request a link by email, and a page to set a new password."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Regain access to an account (Priority: P1)

A person who forgot their password asks for a reset link from the login screen, receives it
by email, and sets a new password.

**Why this priority**: This is the whole feature. Without it, a forgotten password locks a
person out of their household's budget for good.

**Independent Test**: Request a link for an existing account, open it from the email, set a
new password, then log in with it.

**Acceptance Scenarios**:

1. **Given** an existing account, **When** its owner requests a link and sets a new password
   through it, **Then** the new password logs in and the old one no longer does.
2. **Given** sessions open on other devices, **When** the password is reset, **Then** all of
   that account's sessions are closed, and nobody else's.
3. **Given** an email with no account, **When** a link is requested, **Then** the answer is
   the same as for an existing account and no email is sent.
4. **Given** a link that expired, was already used, or was replaced by a newer one, **When**
   it is submitted, **Then** it is refused, the password is unchanged, and the page offers to
   request a new link.

### Edge Cases

- The email cannot be sent: the answer stays the same, since an error would reveal that the
  account exists. The failure is logged.
- The same link is submitted twice at once: only one submission succeeds.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The login screen MUST link to the reset request page.
- **FR-002**: Requesting a link MUST answer identically whether or not the account exists.
- **FR-003**: A link MUST expire after 1 hour, work once, and be stored only as a hash.
- **FR-004**: An account MUST have at most one valid link; a new request replaces it.
- **FR-005**: The new password MUST have at least 8 characters, as at signup.
- **FR-006**: Resetting the password MUST close every existing session of the account.
- **FR-007**: Errors and confirmations MUST be in French and announced to assistive
  technology.

### Key Entities

- **PasswordResetToken**: the one pending reset of a user — token hash and expiry.

## Success Criteria *(mandatory)*

- **SC-001**: A person regains access in under 2 minutes, without outside help.
- **SC-002**: Nothing in the request's answer tells an existing account from an unknown email.

## Assumptions

- Out of scope: rate limiting (no route has any today), changing a password while logged in,
  and logging in automatically after a reset.
