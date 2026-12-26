# Feature Specification: Filtered Row Count on Transaction Lists

**Feature Branch**: `N/A (no git repository)`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Dans les listes \"Transactions\", \"Dépenses\" et \"Revenus\", affiche le nombre de ligne répondant au filtre"

## Clarifications

### Session 2026-12-24

- Q: Le compteur doit-il toujours afficher le nombre exact de transactions correspondant au filtre, même pour un historique de plusieurs milliers de lignes ? → A: Total exact toujours — même pour un historique de plusieurs milliers de lignes, aucun plafond ni approximation.
- Q: Le compteur doit-il se mettre à jour en direct quand un autre membre du foyer ajoute, modifie ou supprime une transaction pendant que la page est ouverte, ou seulement après une action du membre qui regarde la page ? → A: Actions propres uniquement — les changements faits par d'autres membres n'apparaissent qu'au prochain chargement ou changement de filtre.

### Session 2026-12-25

- Q: Combien représentent les transactions trouvées ? → A: À côté de leur nombre, la liste affiche le
  total de leurs revenus et celui de leurs dépenses, calculés eux aussi sur tout l'historique.
- Q: Une échéance tombe aujourd'hui et n'est pas encore enregistrée : compte-t-elle ? → A: Oui. Le
  nombre et les totaux enregistrent d'abord ce qui est dû, comme la liste.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how many transactions match the current filters (Priority: P1)

A member of a foyer is viewing the "Transactions" list (or the "Dépenses" or "Revenus"
variant) and wants to know, at a glance, how many movements match the filters currently
applied — without having to scroll to the end of the list and count rows themselves.

**Why this priority**: This is the entire point of the feature. Without it, nothing else
in this spec has value: the count is the one new piece of information being added to these
pages.

**Independent Test**: Can be fully tested by opening a list with a known number of
transactions, applying no filter, and verifying the displayed count equals the total number
of transactions in that list's scope (all movements for "Transactions", only expenses for
"Dépenses", only income for "Revenus").

**Acceptance Scenarios**:

1. **Given** a foyer with several transactions and no filter applied, **When** a member
   opens the "Transactions" list, **Then** the page displays a count equal to the total
   number of transactions recorded for the foyer.
2. **Given** the "Dépenses" list, **When** a member opens it, **Then** the displayed count
   includes only expenses, never income.
3. **Given** the "Revenus" list, **When** a member opens it, **Then** the displayed count
   includes only income, never expenses.
4. **Given** a list where more rows match the filters than are currently loaded on screen
   (the list loads progressively as the member scrolls), **When** the member reads the
   count, **Then** it reflects every matching transaction, not just the ones already loaded.

---

### User Story 2 - Count updates as filters change (Priority: P2)

A member narrows the list down by typing in the search box, choosing a type or category, or
setting a date range, and expects the displayed count to always describe the filters
currently in effect.

**Why this priority**: A count that does not track the active filters would be actively
misleading, which is worse than no count at all — this is what makes the feature trustworthy
enough to rely on.

**Independent Test**: Can be fully tested by applying a filter that is known to exclude some
transactions and verifying the displayed count drops to the number of transactions actually
matching that filter, then clearing the filter and verifying the count returns to the total.

**Acceptance Scenarios**:

1. **Given** a list showing its full count, **When** a member sets a category, date range,
   or search text, **Then** the count updates to the number of transactions matching every
   active filter together.
2. **Given** a filtered list, **When** a member clears all filters, **Then** the count
   returns to the list's unfiltered total.
3. **Given** filters that match nothing, **When** a member applies them, **Then** the count
   reads 0, consistent with the list's existing "no results" message.

---

### User Story 3 - Count stays correct as transactions change (Priority: P3)

A member adds, edits, deletes, or verifies a transaction they are making themselves, while
the list is open, and expects the count to describe the list as it stands afterward, not as
it stood before the change. Changes made by other foyer members elsewhere are reflected the
next time this member reloads the page or changes a filter, not instantly while their page
sits open.

**Why this priority**: Lower priority than the first two because it's a correctness
refinement of an already-useful feature, rather than something the feature cannot work
without — a member can always refresh the page to see an up-to-date count in the meantime.

**Independent Test**: Can be fully tested by noting the displayed count, recording a new
transaction that matches the active filters, and verifying the count increases by one
without a manual page reload.

**Acceptance Scenarios**:

1. **Given** a list with an active filter, **When** a member records a transaction that
   matches that filter, **Then** the displayed count increases by one.
2. **Given** a list with an active filter, **When** a member edits a transaction so it no
   longer matches that filter (e.g., changes its category away from the filtered one),
   **Then** the displayed count decreases by one.
3. **Given** a list with an active filter, **When** a member deletes a matching
   transaction, **Then** the displayed count decreases by one.

### Edge Cases

- What happens when the filters match zero transactions? The count reads 0, alongside the
  list's existing empty-state message.
- What happens while the list is still loading its first page? No count is shown until the
  first page has loaded, to avoid flashing a wrong or partial number.
- What happens if loading the count fails (e.g., a network error) while the rows themselves
  loaded successfully? The list still displays its rows; the count is simply left out
  rather than showing a wrong value.
- What happens with very large counts (e.g., several thousand matching transactions)? The
  exact number is displayed in full, formatted with the same locale conventions used
  elsewhere in the app — it is never rounded, capped, or approximated regardless of history
  size.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The "Transactions", "Dépenses", and "Revenus" list pages MUST each display a
  count of the transactions matching the filters currently applied on that page.
- **FR-002**: The displayed count MUST represent every transaction matching the active
  filters, regardless of how many rows have been loaded onto the screen so far, and MUST
  stay exact (never rounded, capped, or approximated) no matter how large the foyer's
  transaction history grows.
- **FR-003**: On the "Dépenses" page, the count MUST include only expenses; on the
  "Revenus" page, only income; on the "Transactions" page, both, unless a type filter is
  also applied.
- **FR-004**: The count MUST take into account every filter a member can currently apply on
  these pages together (search text, type, category, and date range), not just one of them.
- **FR-005**: The count MUST update when a member changes any filter, without requiring a
  manual page reload.
- **FR-006**: The count MUST update after the viewing member records, edits, or deletes a
  transaction that affects which transactions match the active filters, without requiring a
  manual page reload. Changes made by other foyer members are not required to update the
  count until this member next reloads the page or changes a filter.
- **FR-007**: When no transaction matches the active filters, the count MUST read 0.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member can state how many transactions match their current filters by
  glancing at the page, without scrolling through or manually counting rows.
- **SC-002**: The displayed count matches the true number of matching transactions in 100%
  of cases, including when the list has more matching rows than are currently loaded on
  screen.
- **SC-003**: After a member changes a filter, or records, edits, or deletes a transaction
  themselves, the displayed count reflects that change within the same page view, with no
  manual reload needed.

## Assumptions

- The count describes the total number of matching transactions across the whole filtered
  list, not just the rows currently loaded on screen (the lists load progressively as a
  member scrolls, per prior work on these pages).
- The count is placed and styled as a small, secondary piece of information on each page
  (e.g., near the filters or above the list), consistent with the app's existing design
  system, rather than as a prominent headline figure.
- "Dépenses" and "Revenus" are the existing type-scoped variants of the "Transactions" list;
  this feature applies the same counting behavior to all three rather than introducing a
  new page.
