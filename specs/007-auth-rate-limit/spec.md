# Feature Specification: Rate Limits on Public Authentication Routes

**Feature Branch**: `007-auth-rate-limit`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Limit login, signup, forgot-password and reset-password by IP
address, and forgot-password by email without revealing whether an account exists."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accounts and mailboxes are protected from floods (Priority: P1)

Nobody can try passwords endlessly, nor fill someone's mailbox with reset emails, while a
person who mistypes a few times is not bothered.

**Why this priority**: This is the whole feature. Finéa holds a household's finances behind a
password that could so far be guessed without any slowdown.

**Independent Test**: Repeat a login until it is refused, wait 15 minutes, log in.

**Acceptance Scenarios**:

1. **Given** 10 attempts on a route from one address within 15 minutes, **When** an 11th
   arrives, **Then** it is refused with 429 and a message in French, even with the right
   password.
2. **Given** a refused address, **When** the 15 minutes are over, **Then** it is served again.
3. **Given** 3 reset requests for one email within an hour, **When** a 4th arrives, **Then**
   the answer is the usual 204, no email is sent and the last link still works.

### Edge Cases

- The email is written with different capitals: it counts as the same mailbox.
- The email is malformed: 400 as before, and it uses none of the email's allowance.
- The backend is behind a proxy: the client's address is counted, not the proxy's.
- A client forges `X-Forwarded-For`: ignored unless a proxy has been declared.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `login`, `signup`, `forgot-password` and `reset-password` MUST each accept at
  most 10 requests per IP address per 15 minutes, counted separately.
- **FR-002**: Beyond that, the answer MUST be 429 with a message in French.
- **FR-003**: `forgot-password` MUST send at most 3 emails per address per hour.
- **FR-004**: Beyond that, the answer MUST be identical to a normal one, whether or not the
  account exists.
- **FR-005**: The number of proxies in front of the backend MUST be configurable, none by
  default.

## Success Criteria *(mandatory)*

- **SC-001**: One address can try at most 960 passwords a day.
- **SC-002**: Nothing in the answer of `forgot-password` tells that an email's limit is reached.

## Assumptions

- A link lives as long as the email limit's window (1 hour), so a person silently limited
  still has a valid link in their mailbox, unless they already used it.
- Out of scope: a limit per account on `login` (it would let anyone lock someone else out),
  limits on the other routes, and a captcha.
