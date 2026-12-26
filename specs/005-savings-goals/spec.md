# Feature Specification: Savings Goals

**Feature Branch**: `005-savings-goals`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Let a household set a savings target (e.g. for a project) and
track progress toward it alongside the existing balance/transactions."

## Clarifications

### Session 2026-12-23

- Q: Should a savings-goal contribution or withdrawal be recorded as its own distinct kind
  of entry that only affects the foyer's overall balance, or should it be recorded as an
  ordinary transaction (so it also shows up in the existing Transactions list and counts
  toward the Dashboard's monthly income/expense totals)? → A: Goal entries are a separate
  record type: they never appear in the Transactions list or the Dashboard's monthly
  income/expense totals, only reducing/restoring the one overall current-balance figure.

### Session 2026-12-25

- Q: What does a goal with a target amount and a target date say about the pace? → A: What is left to
  save, and how much that makes per month until the month of the target date, rounded up to the cent.
  Nothing once the goal is reached or its date has passed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a goal and contribute toward it (Priority: P1)

A member of a foyer creates a savings goal for something the household is saving up for (a
trip, a project, an emergency fund), gives it a target amount, and records money set aside
toward it over time.

**Why this priority**: This is the entire feature in its smallest useful form. Without the
ability to create a goal and track money going into it, there is nothing to show.

**Independent Test**: Create a goal with a name and target amount, record one contribution,
and confirm the goal shows an updated saved amount and progress toward its target.

**Acceptance Scenarios**:

1. **Given** a foyer with no savings goals, **When** a member creates a goal with a name and
   a target amount, **Then** the goal appears with a saved amount of 0 € and 0% progress.
2. **Given** an existing goal, **When** a member records a contribution, **Then** the goal's
   saved amount increases by that amount and the foyer's current balance decreases by the
   same amount.
3. **Given** a goal whose saved amount reaches or exceeds its target amount, **When** a
   member views the goal, **Then** it is clearly marked as achieved.

---

### User Story 2 - See all goals alongside the household's balance (Priority: P2)

A member views every savings goal the foyer has, each with its own progress, and sees that
money already set aside in goals is reflected as unavailable for everyday spending wherever
the household's balance is shown.

**Why this priority**: Extends the core value from a single goal in isolation to the full
household picture, keeping the dashboard's balance honest when money has been earmarked.

**Independent Test**: Create two goals, contribute to each by a different amount, then open
the goals list and the existing dashboard — confirm each goal shows its own progress and the
dashboard's current balance is reduced by the total held across all goals.

**Acceptance Scenarios**:

1. **Given** multiple goals with different progress levels, **When** a member views the
   goals list, **Then** each one shows its name, target amount, saved amount, and progress.
2. **Given** money already contributed across one or more goals, **When** a member views the
   foyer's current balance, **Then** that balance excludes the money held in goals.

---

### User Story 3 - Correct or wind down a goal (Priority: P3)

A member adjusts a goal's target, withdraws money back out of a goal when the household
needs it or a contribution was recorded by mistake, or removes a goal that's no longer
wanted.

**Why this priority**: Keeps the feature accurate and tidy over time, but the household gets
full value from Stories 1 and 2 without it.

**Independent Test**: Edit a goal's target amount and confirm its progress percentage
recalculates; withdraw part of a goal's saved amount and confirm the goal's saved amount
decreases while the foyer's balance increases by the same amount; delete a goal and confirm
it and its history disappear.

**Acceptance Scenarios**:

1. **Given** an existing goal, **When** a member edits its target amount, **Then** its
   progress percentage recalculates against the new target.
2. **Given** a goal with a saved amount, **When** a member records a withdrawal no larger
   than that saved amount, **Then** the goal's saved amount decreases and the foyer's balance
   increases by the same amount.
3. **Given** an existing goal, **When** a member deletes it, **Then** the goal and its
   contribution/withdrawal history no longer appear anywhere in the foyer.

---

### Edge Cases

- What happens when a member tries to withdraw more than a goal's current saved amount? The
  withdrawal MUST be rejected.
- What happens when a goal's target amount, a contribution, or a withdrawal is entered as
  zero or negative? The entry MUST be rejected.
- What happens when a goal's target date passes without the goal being achieved? The goal is
  shown as overdue, using a neutral label rather than a warning tone, consistent with the
  product's non-judgmental editorial voice.
- What happens when two members edit or contribute to the same goal at nearly the same time?
  The second request MUST be rejected if it was based on an out-of-date version of the goal,
  the same way concurrent edits to a recurring rule are already handled.
- What happens when a foyer has no savings goals yet? The goals view MUST show a clear empty
  state rather than an error or a blank page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow a foyer member to create a savings goal with a name and a
  positive target amount.
- **FR-002**: System MUST allow a savings goal to optionally have a target date.
- **FR-003**: System MUST allow a foyer member to record a contribution (a positive amount)
  toward an existing goal, increasing that goal's saved amount.
- **FR-004**: Recording a contribution MUST also reduce the foyer's current balance by the
  same amount, since money moved into a goal is no longer available for general spending.
  This applies everywhere the foyer's current balance is shown, including the existing
  Dashboard.
- **FR-005**: System MUST allow a foyer member to record a withdrawal from a goal, decreasing
  that goal's saved amount and increasing the foyer's current balance by the same amount.
- **FR-006**: System MUST reject a withdrawal that is greater than the goal's current saved
  amount.
- **FR-007**: System MUST reject a target amount, contribution, or withdrawal that is zero or
  negative.
- **FR-008**: System MUST display, wherever goals are listed, each goal's saved amount,
  target amount, and progress toward that target.
- **FR-009**: System MUST mark a goal as achieved once its saved amount reaches or exceeds
  its target amount, and MUST distinguish achieved goals from in-progress ones without
  relying on color alone.
- **FR-010**: System MUST mark a goal whose target date has passed without being achieved as
  overdue, using a neutral, non-judgmental label.
- **FR-011**: System MUST allow a foyer member to edit an existing goal's name, target
  amount, or target date.
- **FR-012**: System MUST allow a foyer member to delete a goal, which also removes that
  goal's contribution and withdrawal history.
- **FR-013**: System MUST scope every goal and its contributions/withdrawals to a single
  foyer, visible only to that foyer's own members.
- **FR-014**: System MUST require edits, contributions, and withdrawals to reference the
  goal's current version, and MUST reject the request when that version is stale.
- **FR-015**: Every contribution and withdrawal MUST be a real, recorded event — never a
  projection — and MUST remain distinguishable from projected figures everywhere it appears.
- **FR-016**: A contribution or withdrawal MUST remain a separate kind of record from the
  foyer's regular transactions: it MUST NOT appear in the Transactions list and MUST NOT
  count toward the Dashboard's recorded income/expense totals for a month — it only affects
  the foyer's one overall current balance figure.

### Key Entities *(include if feature involves data)*

- **Savings Goal**: A household's savings target. Holds a name, a target amount, an optional
  target date, a saved amount (derived from its contributions and withdrawals), whether it
  has been achieved, and the foyer it belongs to.
- **Goal Entry**: A single real money movement into or out of a goal — either a contribution
  or a withdrawal — holding an amount, a date, the goal it belongs to, and the member who
  recorded it. Kept separate from the Transaction entity (002): it never appears in the
  Transactions list, only in the goal it belongs to and in the foyer's overall balance.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member can create a new savings goal and record its first contribution in
  under 1 minute.
- **SC-002**: Every displayed goal's saved amount and progress exactly match the sum of that
  goal's recorded contributions and withdrawals, with no discrepancy.
- **SC-003**: The foyer's main balance always exactly reflects recorded transactions minus
  money currently held in goals, with zero discrepancy.
- **SC-004**: A member can tell, within 5 seconds of opening the goals view, how much more is
  needed to reach each goal's target.

## Assumptions

- Savings goals are shared, foyer-wide pots rather than individual per-member targets,
  consistent with Finéa's shared-household budgeting model.
- Contributions and withdrawals are recorded manually; automatic/recurring allocation toward
  a goal (e.g., "save 50 € every month automatically") is out of scope for this feature.
- The app has no notification system; a goal becoming overdue or achieved is only shown when
  a member views the relevant page, not pushed via an alert or email.
- Achieved goals stay visible rather than being auto-archived, so a household can see its
  savings history; a member removes a goal manually when it's no longer wanted.
- Any foyer member — not only the foyer's admin — can create, edit, contribute to, withdraw
  from, or delete a goal, consistent with how Transactions and Recurring Rules already work.
