<!--
Sync Impact Report
Version change: 1.0.0 → 1.1.0 (MINOR: expanded guidance)
Rationale: a foyer can now keep its budget in another currency than the euro
  (specs/021-foyer-currency), and each member reads amounts in their own language
  (specs/020-member-language). The two principles that named the euro now name the foyer's
  currency. What they protect, an explicit and consistent currency, is unchanged.
Modified principles (titles unchanged):
  - I. Financial Accuracy & Data Integrity: "Currency (EUR)" → the foyer's currency, one per
    foyer, EUR by default, never converted
  - IV. Accessibility & Inclusive Communication: "explicit EUR formatting" → explicit
    formatting in the foyer's currency
Added sections: none
Removed sections: none
Existing foyers keep EUR, so the specs that mention euros stay valid.
Deferred TODOs: none.
-->

# Finéa Constitution

## Core Principles

### I. Financial Accuracy & Data Integrity (NON-NEGOTIABLE)
All monetary calculations — balances, projections, and recurring-transaction generation —
MUST be deterministic, auditable, and covered by automated tests before release. Currency
and rounding handling MUST be explicit and consistent across every layer. A foyer has exactly
one currency, EUR by default; a recorded amount MUST NEVER be converted or changed by a change
of currency. No change to money-math logic MUST merge without a test proving correctness
against known inputs/outputs.
Rationale: Finéa's entire value proposition is a trustworthy balance and projection
(Finea.md); a calculation error directly undermines the product's reason to exist.

### II. Real vs. Projected Data Separation (NON-NEGOTIABLE)
Actual (recorded) transactions and projected/future transactions MUST remain
distinguishable at every layer: data model, API, and UI. The UI MUST never present a
projection as a confirmed fact, and MUST give forecasted amounts a visually distinct
treatment (docs/DESIGN.md §8.5, §9).
Rationale: this separation is explicitly named as Finéa's differentiating feature in both
Finea.md and docs/DESIGN.md §8.3; conflating the two breaks user trust in the product's core
promise.

### III. Household & Member Data Model Integrity
Every transaction, recurring rule, and balance MUST be scoped to a foyer (household) and
attributable to a member. Access control MUST ensure a member can act only within foyers
they belong to. Joining a foyer MUST happen only through an invitation from an existing
member.
Rationale: the household-with-multiple-members model (Finea.md, "Principe") is the
foundational domain invariant; breaking foyer scoping is both a data-leak risk and a
correctness risk.

### IV. Accessibility & Inclusive Communication (NON-NEGOTIABLE)
All interfaces MUST meet WCAG 2.2 AA contrast and full keyboard-navigation requirements.
Information MUST NEVER be conveyed by color alone — red/green/orange cues MUST always be
paired with a label or icon. Financial amounts MUST use tabular figures and MUST show the
foyer's currency explicitly, formatted for the reader's language.
Rationale: mandated directly in docs/DESIGN.md §3.2 and §13 as integral to product quality, not
optional polish, for an application whose subject matter (money) carries emotional weight.

### V. Simplicity & Editorial Restraint
Every feature and screen MUST serve one of the three guiding questions: "Où en est mon
budget ?", "Où va mon argent ?", "Combien me restera-t-il à la fin du mois ?" (docs/DESIGN.md §8.1).
Decorative gradients, heavy shadows, glass effects, and non-functional animation MUST be
avoided. Animations, when used, MUST stay within 150–250 ms and MUST respect
reduced-motion system preferences.
Rationale: docs/DESIGN.md §2.1, §12, and §15 establish sobriety and simplicity as absolute
principles that come before visual flourish, not aesthetic preferences to trade off.

## Design & Experience Standards

docs/DESIGN.md is the binding design-system reference for Finéa: color palette, typography,
spacing, component shapes, iconography, and editorial tone. Any visual or UX decision not
already settled by a Core Principle above MUST defer to docs/DESIGN.md rather than introduce a new
convention. Editorial tone MUST stay clear, pedagogical, and reassuring, and MUST never be
guilt-inducing (docs/DESIGN.md §14) — this applies to UI copy, error messages, and notifications
alike.

## Development Workflow & Quality Gates

Features MUST be specified (`/speckit-specify`) and planned (`/speckit-plan`) before
implementation begins. Any change touching money math (Principle I), the real/projected
distinction (Principle II), or foyer/member scoping (Principle III) MUST include an
automated test demonstrating correctness before merge. A pull request touching one of
these three domains MUST state in its description which principle(s) it affects and how
compliance was verified. Accessibility (Principle IV) MUST be checked — contrast and
keyboard navigation at minimum — before a UI change is considered done.

## Governance

This constitution supersedes any conflicting ad-hoc practice. Amendments are made via
`/speckit-constitution`, MUST document the rationale for the change, and MUST update the
version per the semantic versioning policy below:
- MAJOR: backward-incompatible removal or redefinition of a principle.
- MINOR: a new principle or materially expanded guidance is added.
- PATCH: wording, clarification, or non-semantic fixes.

Compliance MUST be checked during `/speckit-analyze` and `/speckit-plan` runs; any plan or
spec that conflicts with a Core Principle MUST either be revised or justify the exception
explicitly in that artifact's Complexity Tracking section. Use docs/DESIGN.md for day-to-day visual
and UX decisions, and Finea.md for product-scope questions; this constitution governs only
the non-negotiable invariants that supersede both.

**Version**: 1.1.0 | **Ratified**: 2026-12-23 | **Last Amended**: 2026-12-25
