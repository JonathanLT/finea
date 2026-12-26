---

description: "Task list for 012-proactive-alerts"
---

# Tasks: Alertes proactives

**Input**: Design documents from `/specs/012-proactive-alerts/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: Included — Constitution Principle I mandates an automated test for any change
touching money math, and both US1's and US2's alert math qualify.

**Organization**: Tasks are grouped by user story. No `contracts/` directory exists (no new
HTTP contract — research.md Decision 1), and no Setup phase beyond what Foundational
already covers (no new dependency, schema, or migration — this is a pure frontend change).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to

## Path Conventions

Web app: `frontend/src/`, `frontend/tests/`. `backend/` is unchanged by this feature.

---

## Phase 1: Setup & Foundational (Shared Infrastructure)

**Purpose**: The `Alert` type and the data both user stories read from, and the
`computeAlerts` entry point they each add a branch to.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T001 [P] In `frontend/src/lib/insights.ts`, define the `Alert` type: `kind:
  "solde_negatif" | "echeance_a_risque"`, `severity: "warning" | "danger"`, `amountCents:
  number`, `label: string`, `occurrenceKey: string | null` (data-model.md's `Alerte.kind` /
  `.severity` / `.amountCents` / `.label` / `.occurrenceKey`).
- [X] T002 In `frontend/src/components/NotificationsMenu.tsx`, fetch `dashboardApi.get(foyerId)`
  (current month) and `dashboardApi.get(foyerId, shiftMonth(currentMonth(), 1))` (next
  month) in parallel alongside the existing `recurringRulesApi.list` call (research.md
  Decision 3), storing both `MonthlyOverview` results in state; on fetch failure, degrade
  the same way the component already does for `rules` (stay quiet, show no alerts).
- [X] T003 [P] In `frontend/src/lib/insights.ts`, add `computeAlerts(currentOverview:
  MonthlyOverview, nextOverview: MonthlyOverview, today: string): Alert[]` returning `[]`
  (both branches filled in by US1/US2 below), and call it from `NotificationsMenu.tsx` once
  both overviews have loaded. [Depends on T001, T002]

**Checkpoint**: Foundation ready — US1 and US2 each fill in one branch of `computeAlerts`
and can be implemented and tested independently of each other.

---

## Phase 2: User Story 1 - Alerte de solde prévisionnel négatif (Priority: P1) 🎯 MVP

**Goal**: Show a `danger` alert in the bell, on every page, once the current month's
projected end-of-month balance is negative.

**Independent Test**: Push a foyer's projected end-of-month balance negative (future
expenses, one-off or recurring) and confirm the alert appears; reduce them and confirm it
disappears (spec.md's own Independent Test for this story).

### Implementation for User Story 1

- [X] T004 [US1] In `computeAlerts` (`frontend/src/lib/insights.ts`), when
  `currentOverview.endOfMonthBalanceCents < 0`, emit one `Alert` with `kind:
  "solde_negatif"`, `severity: "danger"`, `amountCents: -endOfMonthBalanceCents`
  (data-model.md computation algorithm step 1), and a label using the "estimé" wording
  (research.md Decision 6), e.g. `` `Votre solde estimé en fin de mois sera négatif de
  ${formatWholeEuros(amountCents)}` ``.
- [X] T005 [P] [US1] Unit tests in `frontend/tests/unit/insights.test.ts`: a positive
  `endOfMonthBalanceCents` emits no `solde_negatif` alert; a negative one emits exactly one
  with `amountCents` equal to the deficit and a label containing the formatted amount.
  [Depends on T004]
- [X] T006 [US1] In `NotificationsMenu.tsx`, render each `solde_negatif` alert above the
  existing "Échéances des 7 prochains jours" list, with a `lucide-react` `TriangleAlert`
  icon plus `tint-red`/`expense-text` styling and the alert's label as text (research.md
  Decision 6; FR-008 — never color alone). [Depends on T004]

**Checkpoint**: US1 fully functional and independently testable (quickstart.md Scenario 1).

---

## Phase 3: User Story 2 - Alerte avant une échéance récurrente à risque (Priority: P2)

**Goal**: Mark, inside the existing échéances list, any occurrence due within 7 days whose
cumulative effect (combined with every other due amount up to its date) would put the
foyer's balance in the red at that date.

**Independent Test**: Create a recurring rule due within 7 days whose prélèvement, combined
with every other amount already due by that date, would put the foyer's projected balance
negative at that date; confirm it is marked distinctly from ordinary échéances (spec.md's
own Independent Test for this story).

### Implementation for User Story 2

- [X] T007 [US2] In `computeAlerts`, merge `currentOverview.upcomingOccurrences` and
  `nextOverview.upcomingOccurrences`, keep only those with `date <= isoDay(7)`, sort
  ascending by `date`, and fold over them starting at `currentOverview.currentBalanceCents`
  (data-model.md computation algorithm step 2) to get a running total after each one.
- [X] T008 [US2] For every **expense** occurrence from T007 whose running total, after
  applying it, is negative, emit an `Alert` with `kind: "echeance_a_risque"`, `severity:
  "warning"`, `amountCents` equal to the (positive) resulting deficit, `occurrenceKey:
  \`${recurringRuleId}:${date}\`` (data-model.md `Alerte.occurrenceKey`), and a label
  naming the occurrence (its rule's note, or its category label) and the deficit. An
  `income` occurrence still updates the running total but is never itself flagged (it is
  not "un prélèvement" per FR-003's own wording — research.md Decision 4). More than one
  occurrence may be flagged (spec.md Edge Cases — simultaneous alerts). [Depends on T007]
- [X] T009 [P] [US2] Unit tests in `frontend/tests/unit/insights.test.ts`: an expense
  occurrence that alone would not cause a deficit is not flagged; one that, combined with
  an earlier occurrence already due before it, pushes the running total negative is
  flagged with the correct deficit; an occurrence beyond the 7-day window is never flagged
  regardless of its amount; two expense occurrences in the window can both be flagged at
  once; an income occurrence arriving while the balance is still negative is never flagged.
  [Depends on T008]
- [X] T010 [US2] In `NotificationsMenu.tsx`, for each row of the existing échéances list,
  check whether any `echeance_a_risque` alert's `occurrenceKey` matches that row's
  `recurringRuleId` + date, and if so render a `warning`-styled inline marker (icon +
  deficit text) on that row (data-model.md "Relationship to the existing échéances list"),
  visibly distinct from unmarked rows (FR-003). [Depends on T008]

**Checkpoint**: US1 and US2 both independently functional (quickstart.md Scenarios 1–3).

---

## Phase 4: User Story 3 - Alerte de dépassement de budget par catégorie (Priority: P3)

**Status**: Deferred — not implemented in this plan.

- [X] T011 [US3] No code task. research.md Decision 5: this story's prerequisite (a
  category-budgets feature) does not exist anywhere in the codebase (confirmed via `grep
  -rli budget backend/src backend/prisma`), so FR-005/FR-006 cannot produce an alert and
  are intentionally left unimplemented; `computeAlerts` emits no `budget_depasse` alert
  kind. Revisit once that feature is specified and shipped.

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Confirm the edge cases and non-functional requirements that cut across US1/US2

- [X] T012 [P] Run quickstart.md Scenario 4 by hand: a foyer with no recurring rules and a
  positive projection shows the bell's existing empty state, with no alert rows.
- [X] T013 [P] Run quickstart.md Scenario 5 by hand: importing a CSV of transactions dated
  in an already-closed past month triggers no alert (FR-009).
- [X] T014 [P] Run quickstart.md Scenario 6 by hand: a non-admin member of the same foyer
  sees the same alerts (FR-004).
- [X] T015 Review every `Alert.label` produced by `computeAlerts` against SC-003/SC-004:
  each is a complete sentence naming its amount in the app's existing signed/whole-euro EUR
  format, identifiable without opening another page, and `severity` is never the only
  signal rendered in `NotificationsMenu.tsx` (an icon and text label are always present
  alongside the color, FR-008). Also confirm `NotificationsMenu` is still mounted
  unconditionally in `TopBar.tsx` (FR-010 — no dedicated navigation needed) and that it
  still refetches on every `pathname` change (FR-002 — recomputed, not cached, whenever
  the user navigates after a change).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup & Foundational (Phase 1)**: No dependencies — can start immediately. BLOCKS all
  user stories.
- **User Story 1 (Phase 2)**: Depends on Phase 1. No dependency on US2.
- **User Story 2 (Phase 3)**: Depends on Phase 1. No dependency on US1 — both add
  independent branches to the same `computeAlerts` function and the same component.
- **User Story 3 (Phase 4)**: Deferred; no dependency to resolve in this plan.
- **Polish (Phase 5)**: Depends on US1 and US2 both being complete.

### Within Each User Story

- A story's unit test task depends on its own implementation task (write-then-verify, not
  TDD-before — the three stories share one function and one component, so tests are
  written against the real branch rather than a stub).
- Each story's component-rendering task depends on its own `computeAlerts` task.

### Parallel Opportunities

- T001 and T003 (both in `insights.ts`, no shared state yet) can be done together; T002
  (the component's fetch) is independent of both and can proceed in parallel.
- T005 and T009 (unit test files, different `describe` blocks) can be written in parallel
  once their respective implementation tasks land.
- T012, T013, T014 (manual quickstart checks) can run in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup & Foundational.
2. Complete Phase 2: User Story 1.
3. **STOP and VALIDATE**: quickstart.md Scenario 1.
4. Deploy/demo if ready — the negative-balance alert alone already answers the product's
   core "Combien me restera-t-il à la fin du mois ?" question.

### Incremental Delivery

1. Setup & Foundational → foundation ready.
2. User Story 1 → test independently → deploy/demo (MVP).
3. User Story 2 → test independently → deploy/demo.
4. User Story 3 stays deferred until its prerequisite feature ships.

---

## Notes

- [P] tasks touch different files, or the same file in non-overlapping ways with no
  ordering dependency between them.
- Both user stories add an independent branch to the same `computeAlerts` function and the
  same `NotificationsMenu.tsx` component — this is a deliberate, documented exception to
  "different files" parallelism (research.md Decision 2/6: one existing notification
  surface, not two), not an oversight.
- Avoid: a second notification surface, color-only severity signaling, treating a
  projection as a settled fact, and any US3 code with nothing yet to compare against.
