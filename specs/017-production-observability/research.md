# Research: Observabilité en production

## Context

This feature has no precedent in the codebase: there is no existing logging library
(`grep` for winston/pino/morgan/sentry/etc. in `backend/package.json` returns nothing), no
Dockerfile/CI config, and no "staff" or cross-foyer role in the data model. Every other
shipped feature extends an existing pattern (reuses `requireFoyerAdmin`, an existing
module, an existing component); this one has to establish the pattern itself. Each
decision below therefore favors the smallest mechanism that satisfies the spec's FRs,
reusing what already exists (`errorHandler.ts`, Prisma/Postgres) rather than adding new
infrastructure or dependencies.

## Decision 1: No new logging/APM dependency — extend the existing `errorHandler`

**Decision**: Add no new package (no pino/winston/Sentry SDK). Reuse the existing
catch-all branch of `backend/src/middleware/errorHandler.ts` (the one that already does
`console.error` + 500 for anything that isn't `HttpError`/`ZodError`) as the single
capture point for FR-002/FR-009, extended to also persist/upsert a `Signalement` row
(Decision 2) before replying. Register two process-level handlers
(`process.on("uncaughtException", ...)`, `process.on("unhandledRejection", ...)`) in
`server.ts` that call the same capture function, for errors outside any request (startup,
edge case in spec.md's Edge Cases).

**Rationale**: `errorHandler` already sits at the end of every request's middleware chain
(`app.ts`) and already distinguishes "expected" errors (`HttpError`, `ZodError` → handled
responses) from unexpected ones (the generic 500 branch) — exactly the "erreur
applicative générale" scope of FR-002/FR-009. No cron/scheduler exists in the codebase
(`generateDueTransactions` runs synchronously inside the request that creates/edits a
recurring rule or loads the dashboard, confirmed by grep — no `setInterval`/`node-cron`
hit), so every financial-calculation call site already executes inside an Express request
and is already covered by this one hook point, plus the two process-level handlers for the
few paths that are not (startup). Constitution V (Simplicity) and the project's existing
practice of adding dependencies only when they solve something the stack can't (e.g.
`csv-parse` in 011) both argue against a logging/APM library for what is, in this app's
current scale, a handful of structured `console.error` lines.

**Alternatives considered**: Sentry/GlitchTip (self-hosted or SaaS) — rejected: requires
provisioning and credentials this plan cannot assume exist, and duplicates what the
extended `errorHandler` already does for a household-scale app. `pino`/`winston` for
structured logging — rejected: `console.error` with a JSON-stringified payload already
produces structured, greppable lines; a dedicated logger adds a dependency for formatting
only.

## Decision 2: Persist signalements as a new Prisma model, not log lines alone

**Decision**: Add one new Prisma model, `Signalement` (data-model.md), in the existing
`backend/prisma/schema.prisma`, following the same pattern as `ImportBatch` (011): a new
table, no change to existing tables' shape. Each capture **upserts** by a `fingerprint`
column (unique) — same fingerprint (same category + same operation/location) increments
`occurrenceCount` and updates `lastSeenAt`; a new fingerprint inserts a new row and is the
only case that triggers Decision 3's notification.

**Rationale**: FR-003 ("regrouper... sous un seul signalement") and SC-006 need a
stateful counter across occurrences, which a log line alone cannot provide (nothing reads
past log lines back to increment a count). Reusing Postgres via Prisma — already the
project's only datastore — needs no new infrastructure. The "always grouped, no time
window" clarification (spec.md Clarifications) means the upsert key is permanent per
fingerprint: a recurrence after weeks updates the same row rather than creating a new one
(this is what the Edge Cases bullet about late reappearance describes).

**Alternatives considered**: An in-memory counter — rejected: lost on every restart/deploy,
defeating FR-008's 30-day retention and SC-004's "identify cause from the signalement
alone" (nothing would survive to consult later). A separate dedicated error-tracking
service — rejected per Decision 1.

## Decision 3: Notification is a single function call, channel unspecified

**Decision**: One function, `notifySignalement(signalement)`, called only when a *new*
fingerprint is inserted (not on a repeat occurrence). Its v1 body: a single
`console.error` of a JSON-tagged line (e.g. prefixed `[SIGNALEMENT]`), distinguishing
severity (`financier` vs `erreur` vs `performance`) in the payload. No pluggable
"channel" abstraction, no config system.

**Rationale**: spec.md's Assumptions explicitly leave the delivery channel unspecified
("tout canal déjà surveillé par l'équipe convient") — there is no requirement to build
toward a specific external integration. A single function is the smallest thing that
satisfies FR-001/002/006 ("signaler... à l'équipe") today (the team's own log
access *is* the channel) and is a one-line change later if the team adopts a specific
tool (swap the function body, nothing else moves) — building a channel-plugin interface
now would be speculative generality the spec doesn't ask for.

**Alternatives considered**: A `NotificationChannel` interface with a default
implementation — rejected as premature abstraction for a single, synchronous call site.

## Decision 4: Severity classification via one new error class

**Decision**: Add one new error type, `FinancialCalculationError` (extends `Error`,
carries an `operation: string`), thrown by the balance/projection/recurring-generation
code paths when they catch an inner failure or detect an incoherent result (e.g.
non-finite amount). `errorHandler`'s capture step checks
`err instanceof FinancialCalculationError` to set `Signalement.severity = "financier"`;
anything else uncaught is `"erreur"`.

**Rationale**: FR-001 requires financial-calculation failures to be distinguished from
general errors "par son niveau de gravité" — this needs *some* signal at the throw site,
and a single marker error class is the minimal one (Constitution I: money-math code paths
already require a correctness test; this adds one `instanceof` branch and one thrown-error
type, not a new validation framework). "Produit un résultat invalide" (not just a thrown
exception) is handled by a small assertion at the end of each calculation function
(balance/projection finite-integer check), throwing `FinancialCalculationError` when
violated — consistent with Constitution I's existing requirement that this code already be
tested.

**Alternatives considered**: Tagging by route/module name string — rejected: a typed error
is the same amount of code and is type-checked, whereas a string tag can silently drift out
of sync with the module it is meant to label.

## Decision 5: Performance-degradation baseline — in-memory rolling window per route

**Decision**: One small Express middleware timing every request (`res.on("finish")`),
keeping, per route, the last N (e.g. 50) durations in memory. A request is flagged as
degraded, and captured as a `Signalement` (severity `"performance"`, fingerprint = route),
when it exceeds both a relative threshold (e.g. 3× the rolling median) and an absolute
floor (e.g. 1000 ms), to avoid flagging a route that is merely fast-but-doubled (5 ms →
15 ms).

**Rationale**: FR-006 needs a "niveau habituel" baseline; computing it from the app's own
recent traffic avoids a separate metrics system (Decision 1). In-memory is a conscious
simplification: it resets on restart/deploy and does not share state across multiple
server instances. This is accepted explicitly here because the app's **Scale/Scope**
(household-scale, single-instance, per every prior plan in this repo) does not currently
warrant a shared metrics store; if the team scales to multiple instances, this specific
piece (not the rest of the feature) would need to move to a shared store.

**Alternatives considered**: A fixed absolute latency threshold only — rejected: "son
niveau habituel" (FR-006, from spec.md) explicitly ties the trigger to the operation's own
normal behavior, not one global number that would be wrong for both a fast health check and
a naturally heavier report endpoint.

## Decision 6: No HTTP endpoint or UI to read signalements — direct DB access

**Decision**: No new API route and no frontend change. The `Signalement` table is read by
the operating team directly (database client/Prisma Studio), the same way they would
inspect any other table.

**Rationale**: FR-007 requires that *only* the operating team can access observability
data and that *no* foyer member can. The app's access-control model (`requireAuth`,
`requireFoyerMember`, `requireFoyerAdmin`) has no concept of a "staff" role distinct from
a foyer member — introducing one would be a new, disproportionate authorization concept
for a feature the spec's own Assumptions say produces "aucune interface visible pour les
membres des foyers." Skipping an HTTP surface entirely satisfies FR-007 by construction (no
foyer member authentication path can reach data that no route exposes), consistent with
Constitution V and FR-010/Assumptions (clarified: backend-only, no new user-facing
surface). This also means Phase 1 produces no `contracts/` artifact (no external interface
is introduced).

**Alternatives considered**: A new "staff" role on `User` plus an authenticated
`/api/observability` route — rejected: materially larger (new role concept across the data
model and every auth middleware) for a need the spec frames as purely internal/ops-facing.

## Decision 7: Retention — no pruning job

**Decision**: FR-008 requires signalements be kept **at least** 30 days. Ship no deletion
logic at all in this iteration; rows accumulate indefinitely in Postgres.

**Rationale**: "At least 30 days" is satisfied by never deleting. A pruning job is work the
spec did not ask for (no maximum retention is stated) and the app's household-scale error
volume makes unbounded accumulation a non-issue for the foreseeable future.

**Alternatives considered**: A scheduled cleanup job — deferred, not rejected outright;
revisit only if and when table growth becomes an actual operational concern.
