# Feature Specification: Transaction Tracking

**Feature Branch**: `N/A (no git repository)`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Transaction tracking - Record income/expense movements for a foyer, classify them by category, and mark them as verified once checked. Foundational — recurring transactions, balance projection, and the dashboard all build on it."

## Clarifications

### Session 2026-12-23

- Q: Which categories should be available for classifying a transaction? → A: A concise, fixed starter list of 8 categories — Expense: Logement, Alimentation, Transport, Loisirs & Sorties, Santé, Autre · Income: Salaire, Autres revenus.
- Q: When two members edit or delete the same transaction at nearly the same time, which change should win? → A: Reject the stale write — if the transaction changed since the acting member last loaded it, their edit/delete is rejected with a conflict, and they must reload and reapply.

### Session 2026-12-25

- Q: Does the free-text search only look at notes? → A: No. It also matches the category, as the
  member reads it in their language, whatever the case and accents, and the exact amount ("23,40").
- Q: How can a member enter the same purchase again? → A: "Dupliquer" opens the form filled in with a
  transaction, dated today.
- Q: How is typing the same thing again made shorter? → A: From its first letter, the label field
  suggests those already used in the foyer, the latest first, and a known label sets its usual
  category as long as the member did not choose one. The labels of an imported statement are left out: nobody types them again.
- Q: How does a member check off a whole bank statement? → A: The list can show only what is left to
  check, and a click on the status of a transaction changes it. Importing the statement can also
  verify at once what it holds (024).
- Q: Who does a transaction belong to? → A: The list names the member who recorded it, as soon as the
  foyer has several (docs/DESIGN.md §8.4).
- Q: Where do subscriptions and clothes go? → A: To two more expense categories, Abonnements and
  Shopping, which docs/DESIGN.md §10 already listed. Transactions already recorded keep their category.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record a transaction (Priority: P1)

A member of a foyer records a single money movement — an expense or an income — giving it
an amount, a category, and a date, so it becomes part of the household's shared financial
history.

**Why this priority**: Nothing else in this feature (or in later features built on it) has
any value without the ability to log a money movement in the first place; this is exactly
what Finéa exists to do ("suivre ensemble leurs dépenses et revenus").

**Independent Test**: Can be fully tested by having a member record one expense and one
income and verifying both appear, correctly attributed, in the foyer's transaction list
immediately afterward — with no other feature required.

**Acceptance Scenarios**:

1. **Given** a member of a foyer, **When** they record an expense with a positive amount, a
   category, and a date, **Then** the transaction exists, is attributed to them and their
   foyer, and appears unverified in the transaction list.
2. **Given** a member of a foyer, **When** they record an income with a positive amount, a
   category, and a date, **Then** the transaction exists, is attributed to them and their
   foyer, and appears unverified in the transaction list.
3. **Given** a member recording a transaction, **When** they submit a zero or negative
   amount, **Then** the system rejects it and explains the amount must be positive.

---

### User Story 2 - View and filter the foyer's transaction history (Priority: P2)

Any member of a foyer reviews the complete list of transactions recorded by every member of
that foyer, and narrows it down by type, category, or date range.

**Why this priority**: Recording a transaction only becomes useful once it can actually be
reviewed as a household — this is what turns individual entries into the shared visibility
("Où va mon argent ?") that is the point of a shared budget.

**Independent Test**: Can be fully tested by having several transactions of different
types, categories, and dates already recorded, then filtering by each dimension in turn and
verifying only matching transactions are shown.

**Acceptance Scenarios**:

1. **Given** a foyer with several recorded transactions, **When** any member views the
   transaction list, **Then** they see every transaction recorded by any member of that
   foyer, each showing its amount, type, category, date, note, and verified status.
2. **Given** a foyer's transaction list, **When** a member filters by type (expense or
   income), **Then** only transactions of that type are shown.
3. **Given** a foyer's transaction list, **When** a member filters by category, **Then**
   only transactions in that category are shown.
4. **Given** a foyer's transaction list, **When** a member filters by a date range,
   **Then** only transactions dated within that range are shown.

---

### User Story 3 - Edit or delete a transaction (Priority: P3)

A member corrects a transaction's amount, type, category, date, or note after the fact, or
removes a transaction entered in error.

**Why this priority**: Mistakes happen — a wrong amount typed, the wrong category picked —
and without a way to correct them, trust in the recorded history erodes.

**Independent Test**: Can be fully tested by editing an existing transaction's fields and
verifying the change is reflected everywhere it is shown, and separately by deleting a
different transaction and verifying it no longer appears for anyone.

**Acceptance Scenarios**:

1. **Given** an existing transaction, **When** any member of that foyer edits its amount,
   type, category, date, or note — whether or not they are the one who originally recorded
   it — **Then** the transaction reflects the new values everywhere it is shown.
2. **Given** an existing transaction, **When** any member of that foyer deletes it, **Then**
   it no longer appears in the foyer's transaction list for anyone.
3. **Given** a person who is not a member of that foyer, **When** they attempt to edit or
   delete one of its transactions, **Then** the system rejects the attempt.
4. **Given** a transaction that another member has changed since the acting member last
   loaded it, **When** the acting member submits their own edit or delete of that same
   transaction, **Then** the system rejects it as a conflict instead of silently overwriting
   the newer change, and the acting member must reload the current version before retrying.

---

### User Story 4 - Mark a transaction as verified (Priority: P4)

A member reviews a recorded transaction against its source (a receipt, a bank statement)
and marks it as verified once confirmed correct — or removes that mark if it turns out to
need correction after all.

**Why this priority**: Finéa explicitly calls out this verification step as part of
building trust in the numbers before they feed into balances and projections, which are
later, separate features.

**Independent Test**: Can be fully tested by marking an unverified transaction as verified
and confirming its status changes immediately and visibly, then removing that mark and
confirming it reverts.

**Acceptance Scenarios**:

1. **Given** an unverified transaction, **When** any member of that foyer marks it as
   verified, **Then** it is shown as verified with a clear label, never relying on color
   alone.
2. **Given** a verified transaction, **When** any member of that foyer removes its verified
   mark, **Then** it reverts to unverified.

---

### Edge Cases

- What happens when a member tries to record a transaction with a zero or negative amount?
- What happens when a member filters the transaction list by a date range that matches no
  transactions?
- What happens when a member who is not part of the foyer tries to view, edit, delete, or
  verify one of its transactions?
- What happens to a member's previously recorded transactions if they later leave or are
  removed from the foyer?
- What happens when two members edit or delete the same transaction at nearly the same
  time?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow a member of a foyer to record a new transaction with a
  positive amount, a type (expense or income), a category appropriate to that type, and a
  date.
- **FR-002**: System MUST allow an optional free-text note on a transaction.
- **FR-003**: System MUST attribute every transaction to the foyer it was recorded in and
  to the member who recorded it, and MUST record when it was recorded.
- **FR-004**: System MUST display, to any member of a foyer, every transaction recorded by
  any member of that foyer, showing its amount, type, category, date, note, and verified
  status.
- **FR-005**: System MUST allow the transaction list to be filtered by type, by category,
  and by date range, usable independently or together.
- **FR-006**: System MUST allow any member of a foyer — not only the member who originally
  recorded it — to edit a transaction's amount, type, category, date, or note after it has
  been recorded.
- **FR-007**: System MUST allow any member of a foyer to permanently delete one of its
  transactions.
- **FR-008**: System MUST allow any member of a foyer to mark one of its transactions as
  verified and to remove that mark again.
- **FR-009**: System MUST indicate a transaction's verified status with a clear label, never
  relying on color alone to convey it.
- **FR-010**: System MUST prevent anyone who is not a member of a foyer from viewing or
  modifying that foyer's transactions.
- **FR-011**: System MUST store every monetary amount in EUR with explicit, consistent
  rounding.
- **FR-012**: System MUST reject an edit or delete of a transaction that has changed since
  the acting member last loaded it, instead of silently overwriting the newer change, and
  MUST require the acting member to reload the current version before retrying.

### Key Entities

- **Transaction**: A single recorded money movement belonging to one foyer. Has a positive
  amount (EUR), a type (expense or income), a category, a date, an optional note, a
  verified flag, and the identity of the member who recorded it and when.
- **Category**: A label used to classify a transaction, scoped to one transaction type
  (expense or income). Fixed starter set — Expense: Logement, Alimentation, Transport,
  Loisirs & Sorties, Santé, Abonnements, Shopping, Épargne, Autre; Income: Salaire, Autres revenus.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member can record a new transaction (amount, type, category, date) in
  under 30 seconds.
- **SC-002**: A member can find a specific past transaction among at least 100 recorded
  ones, using filters, in under 1 minute.
- **SC-003**: Zero recorded instances of a transaction being visible to, or modifiable by,
  someone who is not a member of its foyer.
- **SC-004**: 100% of recorded transactions show their verified status with a non-color-
  only indicator.
- **SC-005**: Correcting a mistaken transaction takes under 30 seconds from opening its
  edit form to the correction being saved.

## Assumptions

- Categories are the fixed 11-item starter set defined under Key Entities (9 expense, 2
  income); letting users create custom categories is out of scope for this feature and may
  be added later.
- A transaction's date may be any day — past, today, or future. This feature concerns only
  manually-recorded, real (actual) transactions; system-generated projected entries from
  recurring rules are an entirely separate feature and data concept (per the project's Real
  vs. Projected Data Separation principle).
- A transaction recorded by a member who later leaves or is removed from the foyer remains
  part of the foyer's shared transaction history.
- Transactions are fully shared within a foyer; there is no private, per-member visibility
  restriction on viewing them ("suivre ensemble leurs dépenses et revenus").
- Recurring/auto-generated transactions, balance calculation, and balance projection are
  out of scope for this feature and are covered by separate, later features.
