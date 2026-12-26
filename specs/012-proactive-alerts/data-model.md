# Data Model: Alertes proactives

No Prisma model, migration, or persisted table. Per spec.md's Key Entities and Assumptions,
an **Alerte** is computed fresh on every page load from data the backend already returns —
never stored, never carries a read/dismissed state. This document describes the computed
shape, not a database schema.

## Alerte (computed, frontend-only type)

Defined in `frontend/src/lib/insights.ts`.

| Field | Type | Notes |
|---|---|---|
| `kind` | `"solde_negatif" \| "echeance_a_risque"` | US3's `"budget_depasse"` is not included — research.md Decision 5 (out of scope, no budget data exists yet). |
| `severity` | `"warning" \| "danger"` | `"warning"` for an at-risk occurrence (US2, not yet a fact); `"danger"` for a negative projected end-of-month balance (US1). Drives the icon/color pairing (research.md Decision 6) — never the only signal (FR-008). |
| `amountCents` | `number` | For `solde_negatif`: the projected deficit (`-endOfMonthBalanceCents`, always `> 0` when the alert exists). For `echeance_a_risque`: the resulting deficit immediately after that occurrence (always `> 0` when the alert exists). |
| `label` | `string` | Full, self-contained French sentence (SC-004: identifiable from its text alone, no other page needed) — e.g. "Votre solde estimé en fin de mois sera négatif de 45 €" or "Le prélèvement de Loyer le 3 janvier mettra le foyer à découvert de 120 €". |
| `occurrenceKey` | `string \| null` | `${recurringRuleId}:${date}` for `echeance_a_risque`, so the existing "échéances des 7 prochains jours" list can mark the matching row as at-risk instead of duplicating it. `null` for `solde_negatif` (not tied to one occurrence). |

## Computation inputs (already-existing types, no change)

- `MonthlyOverview` (`frontend/src/services/dashboardApi.ts`) — fetched for the current
  month and, separately, for next month (research.md Decision 3). Only
  `currentBalanceCents`, `endOfMonthBalanceCents`, and `upcomingOccurrences` are read.
- `RecurringRule` (`frontend/src/services/recurringRulesApi.ts`) — already fetched by
  `NotificationsMenu`; used only to look up a rule's `note`/`category` label for display,
  unchanged from today.

## Computation algorithm (`computeAlerts`, new pure function in `insights.ts`)

1. **Solde négatif (US1)**: if the current month's `endOfMonthBalanceCents < 0`, emit one
   `solde_negatif` alert with `amountCents = -endOfMonthBalanceCents`.
2. **Échéance à risque (US2)**:
   - Merge `upcomingOccurrences` from the current-month and next-month overviews.
   - Sort by `date` ascending; fold over them starting at `currentBalanceCents`,
     accumulating each occurrence's signed amount (`income` adds, `expense` subtracts) into
     a running total.
   - For every **expense** occurrence whose `date <= isoDay(7)` (the existing 7-day cutoff),
     if the running total *after* applying it is negative, emit an `echeance_a_risque`
     alert with `amountCents = -runningTotal` and `occurrenceKey =
     \`${recurringRuleId}:${date}\``. An `income` occurrence still updates the running
     total but is never itself flagged — it is not "un prélèvement" (research.md Decision 4).
   - More than one occurrence can be flagged; each is independent (research.md Decision 4).
3. No alert is retroactive: both inputs only ever describe the current month onward
   (`computeMonthlyOverview` already excludes past-due occurrences, having turned them into
   real transactions) — satisfies FR-009 without extra filtering.

## Relationship to the existing "échéances" list

Unchanged in data source and ordering; only the row's presentation changes. Each échéance
row (already keyed by `recurringRuleId` + its due date in the rendered list) checks whether
an `echeance_a_risque` alert's `occurrenceKey` matches it, and if so renders the risk
marker (icon + inline deficit text) alongside the existing note/amount/date — FR-003's
"distinguée... des échéances habituelles" without a second, duplicate list.
