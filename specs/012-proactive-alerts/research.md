# Research: Alertes proactives

## Decision 1: No backend change — compute alerts entirely from existing endpoints

**Decision**: Add no new Prisma model, migration, or HTTP route. Compute every alert in the
frontend from two endpoints the app already calls elsewhere: `GET /foyers/:id/dashboard`
(current month, and once more for next month) and `GET /foyers/:id/recurring-rules`.

**Rationale**: `computeMonthlyOverview` already returns `currentBalanceCents`,
`endOfMonthBalanceCents`, and `upcomingOccurrences` (every future recurring occurrence
through the viewed month's end, already net of past-due ones which `generateDueTransactionsForFoyer`
turns into real transactions before the response is built). That is exactly the raw
material US1 and US2 need. Spec.md's own Assumptions confirm alerts are "calculées à la
volée... non stockées" — a new persisted entity would contradict the spec. Adding a new
`/alerts` route would duplicate logic `computeMonthlyOverview` already owns.

**Alternatives considered**:
- A new `GET /foyers/:id/alerts` endpoint that re-derives the same figures server-side —
  rejected: duplicates `computeMonthlyOverview`'s math in a second place, the one thing
  Constitution Principle I most wants to avoid (one source of truth for money math).
- Persisting alert state (read/dismissed) — rejected: spec.md's own Assumptions rule this
  out explicitly for this iteration ("ne conservent pas d'état lu/non-lu").

## Decision 2: Where the alerts render — extend the existing bell, not a new surface

**Decision**: Extend `frontend/src/components/NotificationsMenu.tsx` (the bell in `TopBar`,
already rendered on every page once a foyer is active) rather than add a new banner
component.

**Rationale**: FR-001/FR-010 require the alert to live in "l'espace de notifications déjà
existant" and be "consultable depuis n'importe quelle page" — `NotificationsMenu` already
is that space: it is mounted in `TopBar`, which every authenticated, foyer-scoped page
renders, and it already refetches on every navigation (`useEffect` keyed on `pathname`).
`MonthTip.tsx` (the dismissible champagne tip on the Dashboard page) is a different,
unrelated metric (this month's net recorded+upcoming cash flow) and only appears on one
page — it is not a candidate and is left untouched.

**Alternatives considered**: a new global banner/toast — rejected, FR-001 already names
the existing space; a new component would be a second, competing notification surface.

## Decision 3: The 7-day window can cross a month boundary — fetch current + next month

**Decision**: `NotificationsMenu` fetches `dashboardApi.get(foyerId)` (current month) and
`dashboardApi.get(foyerId, shiftMonth(currentMonth(), 1))` (next month) in parallel, merges
their `upcomingOccurrences`, and keeps only those with `date <= isoDay(7)` (the same 7-day
cutoff the component already uses for the existing échéances list).

**Rationale**: `upcomingOccurrences` is bounded by the *viewed* month's end. Near the end of
a month, "les 7 prochains jours" (FR-003) can include dates in the following month, which
the current-month call alone would miss — silently under-reporting risk right when it is
most likely (end of month, balance already thin). Two existing, idempotent calls stay
within "smallest complete change": no new endpoint, no new query parameter.

**Alternatives considered**: extend the backend to accept a `days=7` window directly —
rejected, it would duplicate `collectDueOccurrences`'s pagination logic behind a second
contract when the existing per-month contract already covers it with one extra call.

## Decision 4: US2's running balance is a plain client-side fold

**Decision**: Sort the merged, window-filtered occurrences chronologically, then fold over
them starting at `currentBalanceCents`, accumulating each occurrence's signed amount. An
**expense** occurrence is "à risque" (FR-003) when the running total *after* applying it is
negative; income occurrences still update the running total (they can cure an existing
deficit) but are never themselves flagged — "le prélèvement" (FR-003's own wording) names a
withdrawal, and an incoming payment is not one, however the balance looks right after it.
Each expense occurrence in the window is checked independently against this running total,
so more than one can be flagged (spec.md Edge Cases: "toutes les alertes qualifiées doivent
être affichées simultanément") — including two that compound the same still-unresolved
deficit, since each is independently useful information to the user.

**Rationale**: "le solde prévisionnel du foyer... à leur date d'échéance" (FR-003) reads as
a point-in-time projection, i.e. every due amount up to and including that date already
applied — the same cumulative reading `endOfMonthBalanceCents` already uses for the whole
month, just truncated at an earlier date. `currentBalanceCents` is the correct anchor
because it does not depend on which month is "viewed" (`computeMonthlyOverview` always
computes it as "today's real balance", independent of the `month` query parameter), and
`upcomingOccurrences` already excludes past-due occurrences (they became real transactions
before the response was built), so the fold never double-counts anything already recorded.

**Alternatives considered**: comparing each occurrence's amount against
`endOfMonthBalanceCents` directly (ignoring order/other occurrences) — rejected, it would
flag a harmless small debit as risky whenever a large one lands later in the same month, or
miss a risky one whose own amount is small but lands after other debits already emptied the
account; neither matches "le solde prévisionnel... à leur date d'échéance".

## Decision 5: US3 (category-budget overage) is out of scope for this plan

**Decision**: Do not implement FR-005/FR-006 (budget threshold alerts) in this feature.
Setup + Foundational + US1 + US2 are the full scope of `tasks.md`; US3 gets a short note,
not tasks.

**Rationale**: spec.md's own Assumptions state this explicitly: "La user story 3... suppose
l'existence d'une fonctionnalité de budgets mensuels par catégorie, spécifiée séparément.
Tant qu'elle n'est pas livrée, cette user story ne produit aucune alerte." A repo-wide
search (`grep -rli budget backend/src backend/prisma`) confirms no such model, field, or
endpoint exists anywhere in the codebase. Writing US3's comparison logic now would be dead
code with nothing to compare against and no way to test it meaningfully — exactly what
Constitution Principle V (simplicity) and the project's ponytail convention (no code for a
feature that cannot yet run) argue against. This is a scope boundary the spec already
drew, not a new one invented here.

**Alternatives considered**: stub a `budgetCents` field now so US3 "exists" ahead of its
own feature — rejected, that is the category-budgets feature's own data-model decision to
make, not this one's to anticipate.

## Decision 6: Visual/textual severity levels reuse the existing palette and "estimé" vocabulary

**Decision**: Use the existing `warning` (#D49A50 / `tint-gold`) tokens for the at-risk
7-day occurrence alert (US2 — a heads-up, not yet a fact) and `expense-text` / `tint-red`
for the negative projected end-of-month balance (US1 — the more severe case), each paired
with a `lucide-react` `TriangleAlert` icon and a text label. Alert copy uses "estimé"/
"prévisionnel" wording (e.g. "Votre solde estimé en fin de mois sera négatif de X €"),
matching `Dashboard.tsx`/`BalanceChart.tsx`'s existing vocabulary for projected figures.

**Rationale**: FR-008 and Constitution Principle IV forbid color-only signaling — an icon
and a label satisfy both. Reusing the palette already defined in `tailwind.config.ts`
avoids introducing new design tokens for a one-feature need. The "estimé"/"prévisionnel"
wording is the same one `Dashboard.tsx` (`note={... : "estimés"}`) and `BalanceChart.tsx`
(`"projeté" : "réel"`) already use to mark projected data, satisfying Constitution
Principle II (projections must never be presented as settled fact) with vocabulary users
have already seen elsewhere in the app.

**Alternatives considered**: a dedicated new `AlertBanner` component — rejected for now;
`NotificationsMenu.tsx` is 59 lines and the new rows fit directly without a new file,
consistent with "don't add an abstraction nobody asked for."
