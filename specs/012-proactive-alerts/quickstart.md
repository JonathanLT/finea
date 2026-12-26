# Quickstart: Alertes proactives

Manual validation scenarios. No new backend route exists, so there is no contract test;
`computeAlerts` (data-model.md) has unit tests (`frontend/tests/unit/insights.test.ts`) and
these scenarios validate the feature end-to-end through the bell icon in the top bar.

## Prerequisites

- Backend and frontend dev servers running (`npm run dev` in each, or the repo's usual
  script).
- A signed-in user who is a member of at least one foyer.

## Scenario 1 — Solde prévisionnel négatif apparaît et disparaît (US1)

1. In a foyer whose current month is comfortably positive, open any page. **Expect**: the
   bell shows no `solde_negatif` alert.
2. Record (or create a recurring rule generating) enough expense this month to push the
   dashboard's projected end-of-month balance below zero.
3. Reload any page (not just the Dashboard) and open the bell. **Expect**: a `danger`-styled
   alert reading the projected deficit in EUR, e.g. "Votre solde estimé en fin de mois sera
   négatif de 45 €".
4. Delete or reduce those expenses until the projection is positive again, reload any page.
   **Expect**: the alert is gone.

## Scenario 2 — Échéance à risque distinguée (US2)

1. In a foyer, create a recurring rule whose next occurrence falls within 7 days and whose
   amount, once added to every other due amount up to that date, would push the running
   balance negative at that date.
2. Open the bell on any page. **Expect**: in the "Échéances des 7 prochains jours" list,
   that occurrence's row carries a visible `warning` marker (icon + text) and states the
   resulting deficit — distinct from the other, unmarked rows.
3. Create a second recurring rule, also due within 7 days, whose own amount alone would
   not cause a deficit. **Expect**: its row stays unmarked.

## Scenario 3 — Plusieurs alertes simultanées (Edge Case)

1. Set up a foyer so both Scenario 1 and Scenario 2's conditions hold at once. **Expect**:
   both the `solde_negatif` alert and the at-risk échéance marker are visible together in
   the bell — neither hides the other.

## Scenario 4 — Foyer sans règle ni dépassement

1. In a foyer with no recurring rules and a comfortably positive projection, open the bell.
   **Expect**: "Rien à prévoir cette semaine." and no alert rows — the bell's usual
   empty state, unchanged.

## Scenario 5 — Import historique sans alerte rétroactive (Edge Case, FR-009)

1. Import a CSV of transactions dated entirely in a past, already-closed month.
2. Open the bell. **Expect**: no alert appears as a result of the import — only the
   current month's live projection and the next 7 days' échéances can ever produce one.

## Scenario 6 — Visible pour tout membre (FR-004)

1. As a non-admin member of the same foyer used in Scenario 1 or 2, open the bell.
   **Expect**: the same alerts are visible, unchanged by role.
