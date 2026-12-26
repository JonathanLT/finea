# Feature Specification: Dashboard & Balance Projection

**Feature Branch**: `004-dashboard-balance-projection`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Dashboard & Balance Projection — covers Finea.md's three remaining
bullets together, since they're tightly coupled: a dashboard overview (current balance, this
month's income/expenses, upcoming fixed charges), a projected end-of-month balance, and a
'mode aperçu' to browse a different month."

## Clarifications

### Session 2026-12-23

- Q: Should simply opening the dashboard also trigger today's recurring-rule catch-up
  generation (the same mechanism the Transactions and Recurring Rules pages already use), or
  should the dashboard stay strictly read-only and rely on those other pages having already
  been visited to keep real transactions current? → A: The dashboard also triggers today's
  catch-up generation, same as the Transactions/Recurring Rules pages — self-consistent
  regardless of entry point.

### Session 2026-12-25

- Q: Does the projected end-of-month balance count transactions that a member already recorded for a
  later day of the month? → A: Yes. They are facts, and are part of the month's totals already
  shown next to it.
- Q: What does the list of upcoming recurring transactions show once the month has none left? → A:
  It says so, then shows the next three due dates, under a separate label since they do not count in
  this month's projection.
- Q: What are the running month's income and expenses compared with? → A: The same days of the month
  before ("vs. 1er–25 nov."): three days against a whole month would always look like good news. A
  month that is over is compared with the whole one before it, a month to come with nothing. The
  balance is compared with the last day of the month before ("vs. 30 nov.").
- Q: How does a member find what makes up a category's total? → A: Each category of the breakdown, here,
  in the analyses and in the budgets (019), leads to its expenses over the same days. The month and
  the period on screen are part of the address: going back finds them again.
- Q: Does the projected end-of-month balance (FR-003) only count recurring rules? → A: No longer. It
  also takes off what each category should still cost, from its budget or the last three months (026).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View this month's financial overview (Priority: P1)

A member of a foyer opens the dashboard and immediately sees where the household's budget
stands: the current balance, this month's recorded income and expenses, and a projected
balance for the end of the month that accounts for charges still to come.

**Why this priority**: This is Finéa's own stated differentiator (the projected balance) and
directly answers all three guiding questions the product exists to answer: "Où en est mon
budget ?", "Où va mon argent ?", "Combien me restera-t-il à la fin du mois ?". Without this,
there is no dashboard at all.

**Independent Test**: With some transactions recorded and an active recurring rule in place,
open the dashboard and confirm it shows the current balance, this month's recorded income and
expenses, and a projected end-of-month balance that reflects the recurring rule's still-upcoming
occurrence.

**Acceptance Scenarios**:

1. **Given** a foyer with recorded income and expense transactions, **When** a member opens the
   dashboard, **Then** the current balance equals the sum of all recorded transactions (income
   positive, expenses negative) dated on or before today.
2. **Given** transactions recorded in the current calendar month, **When** a member opens the
   dashboard, **Then** the dashboard shows, separately, this month's total recorded income and
   this month's total recorded expenses.
3. **Given** an active recurring rule with an occurrence still due later this month, **When** a
   member opens the dashboard, **Then** the projected end-of-month balance equals the current
   balance plus that still-upcoming occurrence's amount, and is visibly labeled as a projection,
   distinct from the current balance.
4. **Given** a foyer with no transactions recorded yet, **When** a member opens the dashboard,
   **Then** the dashboard shows a balance of zero with a reassuring empty state rather than an
   error.
5. **Given** an active recurring rule with an occurrence due today or earlier that has not yet
   been generated, **When** a member opens the dashboard — even if they have never visited
   Transactions or Recurring Rules — **Then** that occurrence is generated as a real transaction
   and is reflected in the current balance and this month's recorded income or expenses.

---

### User Story 2 - See upcoming recurring charges for the rest of the month (Priority: P2)

A member sees, as a short list, which recurring charges or income are still due before the
month ends, so they can anticipate what's coming rather than be surprised by it.

**Why this priority**: Answers "Où va mon argent ?" for the immediate future and gives the
projected balance (User Story 1) a concrete, inspectable breakdown instead of a single opaque
number. It builds directly on Recurring Transactions, reusing the projection/timeline scope
that feature explicitly deferred to this one.

**Independent Test**: With an active recurring rule whose next occurrence falls later in the
current month, open the dashboard and confirm that occurrence appears in an upcoming-charges
list with its date, category, and amount, clearly marked as not yet recorded; confirm it
disappears from that list once its date arrives and it has been generated as a real
transaction.

**Acceptance Scenarios**:

1. **Given** an active recurring rule whose next occurrence is later in the current month,
   **When** a member opens the dashboard, **Then** that occurrence appears in the upcoming list
   with its date, amount, and category, labeled as not yet recorded.
2. **Given** an active recurring rule whose next occurrence falls in a later month, **When** a
   member opens the dashboard for the current month, **Then** that occurrence does not appear in
   the current month's upcoming list.
3. **Given** a deactivated recurring rule, **When** a member opens the dashboard, **Then** it
   contributes no upcoming occurrence to the list.
4. **Given** an upcoming occurrence has since become due and been generated as a real
   transaction, **When** the member reopens the dashboard, **Then** that occurrence no longer
   appears in the upcoming list and is instead reflected in the month's recorded income or
   expenses.

---

### User Story 3 - Browse a different month (Priority: P3)

A member steps the dashboard back to see how a past month actually turned out, or forward to
get a preview of a future month, without losing today's own view.

**Why this priority**: This is Finéa's "mode aperçu" — useful for hindsight and planning, but
secondary to seeing today's own situation (User Story 1) and what's immediately upcoming (User
Story 2).

**Independent Test**: From the dashboard, navigate to the previous month and confirm it shows
that month's own recorded income/expenses and its real end-of-month balance (not a projection);
navigate to a future month and confirm it instead shows a fully projected overview.

**Acceptance Scenarios**:

1. **Given** the dashboard is showing the current month, **When** a member navigates to a past,
   fully elapsed month, **Then** the dashboard shows that month's recorded income, recorded
   expenses, and its real (not projected) balance as of that month's end.
2. **Given** the dashboard is showing the current month, **When** a member navigates to a future
   month, **Then** the dashboard shows that month's income and expenses as fully projected
   figures, clearly labeled, and no month-end balance is presented as a confirmed fact.
3. **Given** a member has navigated away from the current month, **When** they ask to return to
   it, **Then** the dashboard returns to today's month with its live current balance and
   projection restored.

---

### Edge Cases

- What happens when a foyer has no transactions and no recurring rules at all? The dashboard
  shows a balance of zero and empty states for the overview and upcoming list, never an error.
- What happens when a viewed month has recorded transactions but the foyer has no recurring
  rules? The projected end-of-month balance (when applicable) equals the current balance
  unchanged, since there is nothing upcoming to add.
- What happens when a transaction is manually recorded with a future date? It counts as
  recorded (real), not projected, for whichever month its own date falls in — a transaction a
  member explicitly entered is a fact, not a forecast, regardless of its date.
- What happens when a member navigates to a month before the foyer existed? The dashboard shows
  zero/empty figures for that month rather than an error.
- What happens when a recurring rule's occurrence is due exactly on the last day of the viewed
  month? It is included in that month's projection and upcoming list (the boundary is
  inclusive).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST compute and display, for the viewed foyer, the current balance as the
  sum of all recorded transactions (income as positive, expense as negative amounts) dated on or
  before today.
- **FR-002**: System MUST compute and display, for the viewed month, the total recorded income
  and the total recorded expenses, each counting only transactions dated within that month.
- **FR-003**: System MUST compute and display a projected end-of-month balance for the current
  month and for any future month, equal to today's current balance (FR-001) plus the amounts of
  every active recurring rule's occurrence that is due on or before the last day of the viewed
  month and not yet recorded as a real transaction — cumulative across every month between
  today and the viewed month's end, since a balance is always a running total, never a
  per-month reset.
- **FR-004**: System MUST visually and textually distinguish every projected figure and every
  projected (not-yet-recorded) occurrence from recorded ones, everywhere this feature displays
  them.
- **FR-005**: System MUST NOT create, modify, or otherwise persist any transaction or recurring
  rule as a side effect of displaying a *projection* (an occurrence dated after today); those
  are computed on the fly and never written to the shared transaction history. This does not
  exempt the catch-up generation of occurrences already due today or earlier (FR-013).
- **FR-006**: System MUST list, for the viewed month, every still-upcoming occurrence of the
  foyer's active recurring rules — due on or before that month's last day but not yet generated
  — each showing its date, category, amount, and type.
- **FR-007**: Any member of a foyer MUST be able to view that foyer's dashboard; a non-member
  MUST be rejected.
- **FR-008**: System MUST let a member navigate the dashboard to any other calendar month, past
  or future, and recompute every figure (recorded income/expenses, balance, and — where
  applicable — projection) for the newly selected month.
- **FR-009**: For a fully elapsed past month, the system MUST present that month's end-of-month
  balance as a real, recorded figure, never labeled as a projection.
- **FR-010**: For the current month or any future month, the system MUST present the
  end-of-month balance as a projection, visibly labeled as such.
- **FR-011**: System MUST treat a manually recorded transaction as recorded for whichever month
  its own date falls in, regardless of whether that date is in the past, today, or the future,
  and MUST NOT treat it as a projection.
- **FR-012**: System MUST exclude a deactivated recurring rule's would-be occurrences from every
  upcoming-charges list and every projected balance.
- **FR-013**: Opening the dashboard MUST also trigger the foyer's active recurring rules'
  catch-up generation for occurrences due today or earlier — the same mechanism already used
  when opening Transactions or Recurring Rules — so the dashboard's own figures stay correct
  regardless of which page a member opens first.

### Key Entities *(include if feature involves data)*

- **Monthly Overview** (derived, not stored): for a given foyer and a given calendar month — its
  recorded income total, recorded expenses total, starting/current balance, and (for the
  current or a future month) projected end-of-month balance. Computed on demand from existing
  Transaction and Recurring Rule records; nothing in this feature is persisted.
- **Projected Occurrence** (derived, not stored): a still-upcoming date on which an active
  recurring rule is due, on or before the viewed month's end, but has not yet been generated as
  a real transaction. Carries the same category, amount, and type the rule would eventually
  generate, and is shown only as a preview.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member sees the foyer's current balance and projected end-of-month balance the
  moment the dashboard loads, with no extra navigation or click required.
- **SC-002**: 100% of projected figures and upcoming (not-yet-recorded) occurrences are visually
  distinguishable from recorded ones in every dashboard view.
- **SC-003**: A member can switch the dashboard to any other month, and see that month's own
  figures, in a single navigation action.
- **SC-004**: Viewing or navigating the dashboard never creates a transaction dated after
  today, never modifies an existing transaction or recurring rule, and never deletes either —
  the only write it can ever cause is generating an occurrence already due today or earlier
  (FR-013), identical to what opening Transactions or Recurring Rules already does.
- **SC-005**: For the viewed month, a member can tell apart every euro that is already certain
  (recorded) from every euro that is still a forecast (projected) without opening any other
  page.

## Assumptions

- The dashboard's richer visualizations (a balance-evolution curve, a category-breakdown ring
  chart, an income/expense bar chart) and secondary elements (budget alerts, a household
  member-activity feed) are valuable but not the differentiating piece Finéa itself calls out
  (the projected balance); they are deferred to a later, dedicated analytics feature. This
  feature scopes to the numeric overview, the upcoming-charges list, and month navigation only.
- "Current balance" sums every recorded transaction dated on or before today; a manually
  recorded transaction dated in the future is excluded from today's current balance but is
  still counted, as a recorded (not projected) amount, in whichever month's figures its own date
  falls into.
- The projection horizon for any viewed month extends only through that month's own last day,
  matching the product's own framing of an end-of-month projection; a multi-month-ahead
  forecast is out of scope for this feature.
- Any foyer member may view the dashboard, consistent with the equal-member-rights precedent
  already established for transactions and recurring rules.
- Month navigation ("mode aperçu") is unbounded in both directions; there is no artificial limit
  on how far back or forward a member can browse.
- Opening the dashboard triggers the same today's-catch-up recurring-rule generation already
  used by Transactions and Recurring Rules (FR-013), so it alone is enough to keep a foyer's
  real transactions current; it never generates anything beyond today, so a future month's
  occurrences through its end are always shown purely as a projection (FR-005).
