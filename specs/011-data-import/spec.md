# Feature Specification: Import Existing Financial Data

**Feature Branch**: `011-data-import`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Système d'import de données existant"

## Clarifications

### Session 2026-12-24

- Q: After an import's file has been read and the preview or final result is ready, should Finéa keep the raw uploaded file afterward, or delete it right away? → A: Delete the uploaded file immediately once the import is confirmed or cancelled — only the resulting transactions/rules/entries (or, for a failed read, the list of problem rows) persist.
- Q: What is the maximum file size an import must support before the system is allowed to reject it as "too large"? → A: 10 MB.
- Q: Who should be able to see the list of past imports for a foyer (needed so an admin can find one to undo) — every household member, or admins only? → A: Every household member can see the list of past imports; only admins can act on it (undo).

### Session 2026-12-25

- Q: Must a bank's file be converted by hand before the import? → A: No, a statement is read as it is
  (024). In a file prepared by hand, labels are accepted in any of the app's languages, as well as
  `;`, `,` or tab between cells, a decimal comma or point, thousands apart (`1 234,50`, `1.234,50`),
  the symbol of the foyer's currency, `31/12/2026`, `31/12/26` or `2026-12-31`, and Windows-1252
  accents. An amount or a date that
  is ambiguous (`1.234`) or impossible is refused with its line, never guessed. A template can be
  downloaded from the page (013).
- Q: Is a series that stopped, such as a cancelled subscription, offered as a recurring rule? → A: No.
  If the file goes on past the next date of the series without it, a rule would bring back expenses
  that never happened: its rows are imported as they are.
- Q: What does a member who is not an admin see? → A: The list of past imports (FR-016), and that
  only an admin can import (FR-014).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bring past transactions into Finéa (Priority: P1)

A household that is just starting to use Finéa, or has been tracking its spending
elsewhere (a spreadsheet, a bank export), has its admin upload a file of its past
transactions so that its balance and history reflect reality from day one, instead of
starting from zero.

**Why this priority**: Without this, every household must re-type its entire transaction
history by hand before Finéa's balance and projections mean anything — this is the
feature's entire reason to exist.

**Independent Test**: Can be fully tested by uploading a file with a handful of past
transactions to an empty foyer and confirming the dashboard balance and transaction list
reflect them exactly as if they had been entered by hand.

**Acceptance Scenarios**:

1. **Given** a foyer with no transactions yet, **When** its admin uploads a file
   containing past income and expense rows, **Then** each valid row becomes a real
   (non-projected) transaction scoped to that foyer, attributed to the admin, and the
   dashboard balance updates accordingly.
2. **Given** a foyer that already has transactions, **When** its admin imports a file
   covering an earlier, non-overlapping period, **Then** the imported transactions are
   added alongside the existing ones without altering or duplicating them.

---

### User Story 2 - Catch problems before anything is saved (Priority: P1)

Before any transaction is actually created, the admin doing the import sees a preview of
what will happen — how many rows were understood, which were skipped as likely duplicates,
and which could not be read at all — so they can fix their file and retry instead of ending
up with silently wrong financial data.

**Why this priority**: Financial accuracy is Finéa's core promise (constitution Principle
I); an import that silently drops or misreads rows would corrupt that trust immediately,
so this cannot ship separately from User Story 1 — it is part of the same minimum import.

**Independent Test**: Can be fully tested by uploading a file that mixes valid rows with a
few rows that have a missing amount, an unreadable date, or a missing type, and confirming
the preview calls out exactly which rows are the problem before anything is saved, and
that cancelling the preview leaves the foyer unchanged.

**Acceptance Scenarios**:

1. **Given** an uploaded file, **When** the system finishes reading it, **Then** the admin
   sees a preview showing how many transactions will be created, how many rows were
   skipped as likely duplicates, and how many could not be understood, before confirming
   anything.
2. **Given** a row with a missing or unreadable amount, date, or type, **When** the preview
   is built, **Then** that row is listed as a problem (identified by its position in the
   file) and is excluded from what would be imported, rather than guessed at.
3. **Given** a row that matches the date, amount, type, and note of a transaction already
   in the foyer, **When** the preview is built, **Then** that row is excluded and listed as
   a likely duplicate, distinct from rows that could not be read at all. Identical rows
   within the file are all kept.
4. **Given** an open preview, **When** the admin cancels instead of confirming, **Then**
   no transaction is created and the foyer is left exactly as it was.

---

### User Story 3 - Undo an import that turned out to be wrong (Priority: P2)

An admin who imported the wrong file, imported into the wrong foyer, or ran the same
import twice by mistake can remove everything that single import added — transactions,
any recurring rule, and any goal entry it created — in one action, instead of having to
find and delete each one by hand.

**Why this priority**: Valuable safety net once imports are a normal part of onboarding,
but the preview in User Story 2 already prevents most mistakes before they happen, so this
can follow rather than ship simultaneously.

**Independent Test**: Can be fully tested by completing an import, confirming everything
it created exists, undoing that import, and confirming all of it is gone while everything
else in the foyer is untouched.

**Acceptance Scenarios**:

1. **Given** a completed import, **When** the admin undoes it, **Then** every transaction,
   recurring rule, and goal entry that import created is removed and the dashboard balance
   updates accordingly.
2. **Given** a completed import whose transactions were later edited, verified, or used to
   fund a savings goal by any member, **When** the import is undone, **Then** the admin is
   warned what else will be affected before the removal is confirmed.
3. **Given** a foyer with two separate completed imports, **When** one of them is undone,
   **Then** the other import's transactions, recurring rules, and goal entries are left
   untouched.

---

### User Story 4 - Recognize recurring spending and set it up automatically (Priority: P2)

A household whose imported history includes rent, salary, or other regularly repeating
transactions doesn't want to see the same row twenty times in their transaction list — it
wants Finéa to notice the pattern and turn it into a Recurring Rule, the same way it would
have been set up by hand.

**Why this priority**: Valuable and explicitly requested, but transactions can always be
imported individually without this, so the core import (P1) can ship before pattern
detection is ready.

**Independent Test**: Can be fully tested by importing a file containing the same type,
category, and amount repeating monthly for several months, and confirming the preview
offers a single Recurring Rule for that group instead of individual rows, which the admin
can accept or decline before confirming.

**Acceptance Scenarios**:

1. **Given** an imported file containing the same type, category, and amount recurring at
   a consistent weekly, monthly, or yearly interval, **When** the preview is built,
   **Then** the system offers to create a single Recurring Rule for that group instead of
   many individual transactions.
2. **Given** a suggested Recurring Rule in the preview, **When** the admin declines it,
   **Then** the underlying rows are imported as plain individual transactions instead.

---

### User Story 5 - Bring savings goal history along with the transactions (Priority: P3)

A household that already tracks contributions toward a savings goal (a house deposit, a
holiday) in its existing records wants that progress to show up against the matching goal
in Finéa, not just as unlabeled transactions.

**Why this priority**: Narrower audience than the core import or recurring-rule
detection — only households that already name their goals in their existing records
benefit, so it can land last.

**Independent Test**: Can be fully tested by importing a file where some rows name a
savings goal, and confirming those rows become goal entries against that goal (created
automatically if it didn't already exist) rather than plain transactions.

**Acceptance Scenarios**:

1. **Given** a row that names an existing savings goal, **When** the import is confirmed,
   **Then** that row becomes a goal entry linked to the goal, exactly as a manually
   recorded contribution would.
2. **Given** a row that names a savings goal that does not yet exist in the foyer,
   **When** the import is confirmed, **Then** the goal is created automatically and the
   row becomes its first entry.

---

### Edge Cases

- What happens when the uploaded file is empty, unreadable, or not the expected kind of
  file at all? The admin is told clearly that the file could not be read, and nothing is
  imported.
- What happens when a file larger than 10 MB is uploaded? The admin is told the file is
  too large and given the 10 MB limit, rather than having the import silently truncate or
  hang.
- What happens when a file's column headers don't match what the system expects at all
  (e.g., a completely unrelated spreadsheet)? The system reports that it could not
  recognize the file's structure rather than importing nonsense data.
- What happens if an admin starts a new import while a previous import from the same
  session still has an unconfirmed preview open? The earlier, unconfirmed preview is simply
  discarded — nothing was saved from it yet.
- What happens when an import is undone after some of its transactions were already linked
  to a savings goal (as the source of a contribution)? Those savings-goal entries are
  removed along with the transaction, and the warning in User Story 3's second scenario
  calls this out before the admin confirms.
- What happens to rows that would form a recurring pattern but the admin declines the
  suggested Recurring Rule? They are imported as ordinary individual transactions instead
  (User Story 4, Scenario 2).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let a foyer's admin upload a file of past transactions for that
  foyer.
- **FR-002**: System MUST build a preview of the import — how many transactions will be
  created, how many rows were skipped as likely duplicates, and which rows could not be
  understood — before creating anything.
- **FR-003**: System MUST let the admin cancel out of the preview without creating or
  changing any data.
- **FR-004**: Once confirmed, every valid row MUST become a real, recorded transaction
  (never a projection) scoped to that foyer, attributed to the importing admin, following
  the same validation rules as a transaction entered by hand (amount, date, type,
  category).
- **FR-005**: System MUST clearly identify, by its position in the file, every row it
  could not understand (missing or invalid amount, date, or type), rather than guessing a
  value or silently dropping the row.
- **FR-006**: System MUST record which import operation created each transaction,
  recurring rule, or goal entry, so that group can be identified and acted on together
  afterward.
- **FR-007**: System MUST let any of the foyer's admins undo a past import — not only the
  admin who ran it, consistent with admins having equal authority over the foyer —
  removing every transaction, recurring rule, and goal entry it created; if any of those
  were since edited, verified, or linked to a savings goal by anyone, the admin undoing it
  MUST be warned what else that removes before it happens.
- **FR-008**: System MUST NOT let an import add, change, or remove anything in a foyer the
  importing admin is not an admin of.
- **FR-009**: Importing MUST NOT create, modify, or remove foyers, members, or
  invitations — its effect is limited to the transactions, recurring rules, and goal
  entries it creates (or, via undo, removes).
- **FR-010**: System MUST accept a file up to 10 MB (enough for at least 1,000 rows)
  without failing outright, and MUST reject anything larger with a clear "file too large"
  message rather than truncating or hanging.
- **FR-011**: System MUST detect, among the transactions an import would create, groups
  that share the same type, category, and amount and repeat at a consistent weekly,
  monthly, or yearly interval, and MUST offer to create a single Recurring Rule for each
  such group as part of the same import, with the admin able to decline the suggestion and
  keep the group as plain individual transactions instead. In a
  file that a member prepared, a label that comes back once in each calendar month, whatever the
  day, MUST be offered too when its amount stays within 10 % of the usual one (a salary: at
  any amount); the rule takes the median of the last three. The rules that such a file creates
  MUST NOT add transactions up to the day of the import: the balance stays the file's (amended
  2026-12-29).
- **FR-012**: System MUST let the imported file identify, per row, which savings goal (by
  name) a contribution or withdrawal belongs to; when the named goal does not already exist
  in the foyer, the system MUST create it; matched rows MUST become goal entries linked to
  the transaction they came from, exactly as a manually recorded goal movement would.
- **FR-013**: On a row that matches the date, amount, type, and note of a transaction
  already in the foyer, the system MUST automatically exclude it from creation and report
  it in the preview as a likely duplicate, distinct from rows that could not be understood
  at all (FR-005). Each transaction answers for one row only, and identical rows within the
  file MUST all be imported: otherwise the balance would differ from the file's
  (amended 2026-12-28).
- **FR-014**: Only a foyer's admins MUST be able to start or undo an import for that
  foyer; every transaction, recurring rule, and goal entry an import creates MUST be
  attributed to the admin who ran it, the same way manually-entered records are
  attributed to whoever created them.
- **FR-015**: System MUST delete the uploaded file immediately once the import is
  confirmed or cancelled; only the resulting transactions, recurring rules, and goal
  entries — or, for a file that could not be read at all, the report of what went
  wrong — persist afterward.
- **FR-016**: System MUST let every member of a foyer see the list of past imports for
  that foyer (who ran each one, when, and how many rows it affected); only the foyer's
  admins may act on that list (undo, per FR-007).

### Key Entities *(include if feature involves data)*

- **Import Batch**: One upload-and-confirm operation. Records which foyer it was run for,
  which admin ran it, when, the source file's name, and how many rows succeeded, were
  skipped as duplicates, or could not be understood, plus whether it has since been
  undone. Every transaction, recurring rule, and goal entry it creates is linked back to
  it, so they can be found and removed together. Visible to every member of the foyer;
  only admins may undo one.
- **Transaction**: unchanged in meaning from the rest of the product — an imported
  transaction is a normal, real (non-projected) transaction that additionally remembers
  which Import Batch, if any, created it.
- **Recurring Rule**: unchanged in meaning from the rest of the product; an import may
  create one directly when it detects a repeating pattern (FR-011), instead of the
  individual transactions that would otherwise make it up.
- **Savings Goal / Goal Entry**: unchanged in meaning; an import may create a goal (when
  named in the file but not yet existing) and goal entries for rows that name it (FR-012).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A household with up to 1,000 past transactions in a spreadsheet can have all
  of them reflected correctly in Finéa — balance included — in under 5 minutes, with no
  manual re-entry.
- **SC-002**: Every row an import could not understand, or skipped as a likely duplicate,
  is reported individually, by its position in the file, so an admin can fix their file or
  confirm a skip without guessing why.
- **SC-003**: A wrong import can be fully undone in under 30 seconds, without the admin
  having to find or delete any transaction, recurring rule, or goal entry by hand.
- **SC-004**: Imported transactions are indistinguishable, in every dashboard and
  projection view, from transactions entered by hand — no separate "imported" treatment
  leaks into the numbers a household sees.
- **SC-005**: When an imported file contains a clearly recurring pattern, the household
  sees it offered as a single recurring rule rather than a wall of identical transactions,
  with no manual setup required afterward.
- **SC-006**: A household that already labels its savings contributions in its existing
  records sees those contributions already counted toward the right goal in Finéa
  immediately after import, with no manual re-entry.

## Assumptions

- The uploaded file is a CSV (comma-separated spreadsheet export) — the common format any
  bank export or spreadsheet tool can produce. Bank- or software-specific formats (OFX,
  QIF, a particular bank's proprietary export) are out of scope for this feature. The CSV statement
  of a bank is the subject of 024.
- The file is expected to use column headers the system recognizes as corresponding to a
  transaction's existing fields (date, amount, type, category, note) plus an optional
  savings-goal name per row; the exact matching behavior for slightly different header
  names is an implementation detail, not a business rule this specification constrains.
- Amounts in the file are in euros, consistent with the rest of the product, which does not
  support any other currency.
- A recurring pattern is recognized once the same type, category, and amount repeat at a
  consistent weekly, monthly, or yearly interval at least three times within the imported
  file; fewer repeats are imported as plain individual transactions.
- A savings goal named in a row is matched to an existing goal in the foyer by name
  (case-insensitive); when no match exists, a new open-ended goal (no target amount or
  date) is created automatically.
- Importing is restricted to a foyer's admins, matching the existing admin-gated pattern
  used for inviting members; every record an import creates is attributed to the admin
  who ran it, but any of the foyer's admins — not only that one — may undo it, consistent
  with how admin authority already works elsewhere (e.g., cancelling an invitation).
