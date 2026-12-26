# Implementation Plan: Alertes proactives

**Branch**: `012-proactive-alerts` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-proactive-alerts/spec.md`

## Summary

Surface three proactive alerts (negative projected end-of-month balance, an at-risk
recurring due date within 7 days, and — deferred, see research.md Decision 5 — category
budget overage) in the existing notification bell (`NotificationsMenu.tsx`), computed live
on every page load from data the dashboard endpoint already returns. No new backend route,
model, or migration; no persistence of alert state.

> **Revision 2026-12-25**: `computeAlerts` moved to the server (`backend/src/modules/alerts`), so
> that the emails (018) can use it, and user story 3 is implemented with the budgets of 019. What
> follows describes the first, frontend-only version.

## Technical Context

**Language/Version**: TypeScript (frontend: React 18 + Vite; backend: Node.js/Express —
unchanged by this feature)

**Primary Dependencies**: None new. Reuses `dashboardApi`, `recurringRulesApi`,
`lucide-react` (icons), existing Tailwind color tokens.

**Storage**: N/A — alerts are computed, never persisted (spec.md Assumptions).

**Testing**: Vitest (frontend unit tests in `frontend/tests/unit/`); no new backend test
(no backend code changes).

**Target Platform**: Web (existing React SPA).

**Project Type**: Web application (existing `backend/` + `frontend/` split) — this feature
is frontend-only.

**Performance Goals**: No new regression on navigation cost: the bell already refetches on
every route change; this adds two more `GET /foyers/:id/dashboard` calls (current + next
month) to that existing refetch, each already called elsewhere in the app (e.g. the
Dashboard page itself), not a new endpoint shape.

**Constraints**: Must not introduce a second notification surface (FR-001/FR-010); must
never signal severity by color alone (FR-008, Constitution IV); must visually mark projected
figures as projected, not fact (Constitution II).

**Scale/Scope**: One existing component extended (`NotificationsMenu.tsx`), one existing
module extended (`frontend/src/lib/insights.ts`) with a new pure `computeAlerts` function
and its unit tests. No new files required by the design, though `insights.ts` may be split
if `computeAlerts` makes it unwieldy (judgment call left to implementation).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment |
|---|---|
| I. Financial Accuracy & Data Integrity (NON-NEGOTIABLE) | Applies: `computeAlerts`'s running-balance fold (US2) and deficit amounts (US1/US2) are money math and get a unit test against known inputs/outputs before this is considered done (research.md Decision 4, data-model.md). |
| II. Real vs Projected Data Separation (NON-NEGOTIABLE) | Applies directly: both alerts describe projected figures. Alert copy reuses the app's existing "estimé"/"projeté" vocabulary (research.md Decision 6) so a projection is never read as a settled fact. |
| III. Household & Member Data Model Integrity | Already satisfied by the endpoints reused — both are foyer-scoped and require foyer membership; this feature adds no new access path. |
| IV. Accessibility & Inclusive Communication (NON-NEGOTIABLE) | Applies directly: FR-008 requires an icon/label alongside any color, satisfied by pairing each alert's color with a `TriangleAlert` icon and a full-sentence label (never color alone). |
| V. Simplicity & Editorial Restraint | Applies: this feature exists solely to answer "Combien me restera-t-il à la fin du mois ?" (spec.md's own framing). US3 is deliberately left unimplemented rather than built as dead code against a budget feature that doesn't exist yet (research.md Decision 5). |

**Result**: PASS. No violations; Complexity Tracking is intentionally empty.

## Project Structure

### Documentation (this feature)

```text
specs/012-proactive-alerts/
├── plan.md              # This file
├── research.md           # Phase 0 output
├── data-model.md         # Phase 1 output
├── quickstart.md         # Phase 1 output
└── tasks.md              # Phase 2 output (/speckit-tasks)
```

No `contracts/` directory: no new HTTP contract is introduced (research.md Decision 1) —
this feature only reads from `GET /foyers/:id/dashboard` and `GET /foyers/:id/recurring-rules`,
both already documented by their own features (004-dashboard-balance-projection,
003-recurring-transactions).

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── components/
│   │   └── NotificationsMenu.tsx   # extended: fetch current+next month overview,
│   │                                # render solde_negatif + echeance_a_risque alerts
│   └── lib/
│       └── insights.ts             # extended: new computeAlerts pure function
└── tests/
    └── unit/
        └── insights.test.ts        # extended: computeAlerts unit tests

backend/   # unchanged by this feature
```

**Structure Decision**: Existing web-application layout (`backend/` + `frontend/`),
unchanged. All work lands inside `frontend/src/components/NotificationsMenu.tsx` and
`frontend/src/lib/insights.ts` (plus its test file) — no new source files.

## Complexity Tracking

*No violations — table intentionally empty.*
