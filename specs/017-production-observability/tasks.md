---

description: "Task list template for feature implementation"
---

# Tasks: Observabilité en production

**Input**: Design documents from `/specs/017-production-observability/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md (no
`contracts/` — research.md Decision 6: this feature exposes no external interface)

**Tests**: Included. Constitution I requires an automated correctness test for any change
touching money math before merge, and plan.md's Technical Context commits to Vitest +
Supertest coverage for the fingerprint/upsert logic, the `FinancialCalculationError`
assertions, and the extended error/timing middleware.

**Organization**: Tasks are grouped by user story (spec.md priorities P1–P4) to enable
independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on an incomplete task)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Field constraints cited as `data-model.md`'s `Signalement.<field>`

## Path Conventions

Web application, backend-only for this feature (plan.md Structure Decision): all paths
are under `backend/`. No file under `frontend/` is added or modified.

---

## Phase 1: Setup

**Purpose**: Scaffold the new model and module, no business logic yet

- [X] T001 Add the `Signalement` model to `backend/prisma/schema.prisma`: `severity`
  (enum `financier`/`erreur`/`performance`, required — data-model.md's
  `Signalement.severity`), `fingerprint` (`String`, required, **unique** —
  `Signalement.fingerprint`), `operation` (`String`, required — `Signalement.operation`),
  `detail` (`String`/text, required — `Signalement.detail`), `foyerId` (`String`,
  nullable **plain column, no Prisma `@relation` to `Foyer`, no DB-level FK constraint** —
  `Signalement.foyerId`; see data-model.md Relationships for why), `recordReference`
  (`String`, nullable — `Signalement.recordReference`), `occurrenceCount` (`Int`,
  required, default `1` — `Signalement.occurrenceCount`), `firstSeenAt` (`DateTime`,
  required — `Signalement.firstSeenAt`), `lastSeenAt` (`DateTime`, required —
  `Signalement.lastSeenAt`). Run `npx prisma migrate dev --name add_signalement` from
  `backend/` to generate the migration.
- [X] T002 [P] Create empty module files: `backend/src/modules/observability/signalements.service.ts`,
  `backend/src/modules/observability/performance-baseline.ts`, and
  `backend/src/lib/financialCalculationError.ts`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared capture pipeline every user story builds on

**⚠️ CRITICAL**: No user story below can be independently tested until this phase is done

- [X] T003 In `backend/src/modules/observability/signalements.service.ts`, implement
  `captureSignalement({ severity, operation, detail, foyerId?, recordReference? })`:
  build a `fingerprint` from `severity` + `operation` (+ error type where applicable, per
  research.md Decision 2/Clarification 3 — same fingerprint forever, no time window), then
  upsert on `Signalement.fingerprint` (data-model.md, unique) — on insert, set
  `Signalement.occurrenceCount` to `1` and both `Signalement.firstSeenAt` and
  `Signalement.lastSeenAt` to now; on update, increment `Signalement.occurrenceCount` and
  set `Signalement.lastSeenAt` to now (leave `Signalement.firstSeenAt` unchanged). Return
  whether the call inserted a new row.
- [X] T004 In the same file, implement `notifySignalement(signalement)`: a single
  `console.error` of a JSON-tagged line (prefixed `[SIGNALEMENT]`, including `severity` and
  `operation`) — research.md Decision 3. Call it from `captureSignalement` (T003) only when
  a brand-new fingerprint was inserted, never on a repeat occurrence.
- [X] T005 Extend the existing catch-all branch of `backend/src/middleware/errorHandler.ts`
  (currently `console.error` + 500 for anything not `HttpError`/`ZodError`) to call
  `captureSignalement` with `severity: "erreur"` by default, `operation` set to
  `` `${req.method} ${req.path}` ``, and `detail` set to the error's message + stack —
  before the unchanged 500 response. [Depends on T003, T004]
- [X] T006 [P] Unit tests in `backend/tests/unit/signalements.service.test.ts`: the same
  fingerprint captured twice produces one row with `occurrenceCount = 2`
  (`Signalement.occurrenceCount`) and an unchanged `firstSeenAt`
  (`Signalement.firstSeenAt`); a new fingerprint produces a new row and calls
  `notifySignalement` exactly once; a repeat occurrence does not call it again. [Depends
  on T003, T004]

**Checkpoint**: Any unhandled application error is now captured and grouped. User stories
below add classification, startup/foyer-independent capture, richer context, and
performance detection on top of this.

---

## Phase 3: User Story 1 - Échec de calcul financier (Priority: P1) 🎯 MVP

**Goal**: Distinguish financial-calculation failures from general errors by severity, so
the team can react to the most critical category first.

**Independent Test**: In a test environment, force a balance/projection/recurring-
generation failure and verify a `signalements` row is created with
`severity = "financier"` (data-model.md's `Signalement.severity`), clearly distinguishing
it from a general error.

- [X] T007 [P] [US1] Implement `FinancialCalculationError extends Error` with an
  `operation: string` field in `backend/src/lib/financialCalculationError.ts`
  (research.md Decision 4).
- [X] T008 [P] [US1] In `backend/src/modules/dashboard/dashboard.service.ts`, right
  before `computeMonthlyOverview`'s `return`, assert that `currentBalanceCents`,
  `recordedIncomeCents`, `recordedExpenseCents`, and `endOfMonthBalanceCents` are each a
  finite integer (`Number.isInteger`), throwing `FinancialCalculationError` (with
  `operation: "dashboard.computeMonthlyOverview"`) naming the offending field if any is
  not. [Depends on T007]
- [X] T009 [P] [US1] In `backend/src/modules/recurring-rules/generation.service.ts`,
  inside `generateDueTransactions`, right before the `prisma.transaction.createMany`
  call, assert for every date in `due` that it is a valid `Date`
  (`!Number.isNaN(date.getTime())`) and that `rule.amountCents` is a finite integer,
  throwing `FinancialCalculationError` (with
  `operation: "recurring-rules.generateDueTransactions"`) on violation. (`stepOccurrence`
  in `occurrence-dates.ts` returns a `Date`, not an amount, and is out of scope for this
  assertion.) [Depends on T007]
- [X] T010 [US1] In `backend/src/middleware/errorHandler.ts`, branch before the T005
  default: when `err instanceof FinancialCalculationError`, call `captureSignalement`
  with `severity: "financier"` (data-model.md's `Signalement.severity`) and
  `operation: err.operation` (`Signalement.operation`) instead of the generic values.
  [Depends on T005, T007]
- [X] T011 [P] [US1] Unit tests in
  `backend/tests/unit/financial-calculation-assertions.test.ts`: known-good inputs to
  `computeMonthlyOverview`/`generateDueTransactions` do not throw and return the same
  value as before the assertion was added (Constitution I — the assertion must not change
  the calculation's actual output); known-bad inputs throw `FinancialCalculationError`.
  [Depends on T008, T009]
- [X] T012 [P] [US1] Integration test in
  `backend/tests/integration/financial-calculation-signalement.test.ts`: force a
  calculation failure end-to-end through the API and assert a `signalements` row exists
  with `severity = "financier"` and `operation` identifying the failing calculation.
  [Depends on T010]

**Checkpoint**: User Story 1 is independently functional and testable.

---

## Phase 4: User Story 2 - Erreur applicative générale (Priority: P2)

**Goal**: Catch general application errors — including ones outside any request, like a
startup failure — and confirm repeated occurrences stay grouped.

**Independent Test**: Provoke a non-financial application error in a test environment and
verify the team is informed via a `signalements` row; provoke it again and verify the
occurrences stay grouped in that one row rather than creating a second.

- [X] T013 [P] [US2] In `backend/src/server.ts`, register
  `process.on("uncaughtException", ...)` and `process.on("unhandledRejection", ...)`
  handlers that call `captureSignalement` with `severity: "erreur"` and `foyerId: null`
  (data-model.md's `Signalement.foyerId`, nullable — no foyer is concerned outside a
  request). [Depends on T003]
- [X] T014 [P] [US2] Integration test in
  `backend/tests/integration/general-error-signalement.test.ts`: trigger a generic
  unhandled route error, assert a `signalements` row with `severity = "erreur"` and
  `occurrenceCount = 1`; trigger the identical error again, assert the same row's
  `occurrenceCount` becomes `2` and no second row is created. [Depends on T005]
- [X] T015 [US2] Integration test in
  `backend/tests/integration/startup-error-signalement.test.ts`: simulate an
  `uncaughtException` outside any request, assert a `signalements` row is created with
  `foyerId = null`. [Depends on T013]

**Checkpoint**: User Stories 1 and 2 are both independently functional.

---

## Phase 5: User Story 3 - Contexte de diagnostic (Priority: P3)

**Goal**: Every signalement carries enough context (operation, timing, technical detail,
foyer/record reference) to diagnose the cause without reproducing the problem, and a
foyer-scoped signalement never exposes another foyer's data.

**Independent Test**: Trigger a known error scoped to one foyer while another foyer's data
exists in the database; verify the resulting `signalements` row identifies the correct
foyer/record by reference and contains no other foyer's data, and that `operation` +
`detail` + timestamps are enough to identify the cause.

- [X] T016 [US3] In `backend/src/middleware/errorHandler.ts`, extract the current foyer id
  and pass it as `captureSignalement`'s `foyerId` (data-model.md's `Signalement.foyerId`);
  extract a record identifier when exactly one applies and pass it as `recordReference`
  (`Signalement.recordReference` — a reference only, never another record's own fields).
  **Implementation note**: `req.params.foyerId` is unavailable here — Express resets
  `req.params` once an error bubbles past the sub-router that matched it. Fixed by adding
  a small `/api/foyers/:foyerId` middleware in `app.ts` that stashes it onto
  `req.observabilityFoyerId` (a plain `req` property, never reset by Express), and by
  extracting `recordReference` as the one other uuid found in `req.path` (every id in this
  app is a uuid) besides the foyer's own. [Depends on T005]
- [X] T017 [US3] In `backend/src/modules/observability/signalements.service.ts`, ensure
  `captureSignalement` always writes the error's full message and stack trace into
  `detail` (data-model.md's `Signalement.detail`, required). [Depends on T003]
- [X] T018 [P] [US3] Integration test in
  `backend/tests/integration/signalement-foyer-scoping.test.ts`: trigger an error scoped
  to foyer A while foyer B also exists; assert the resulting row's `foyerId` is A's id and
  that no field on that row contains any of foyer B's data. [Depends on T016]
- [X] T019 [P] [US3] Integration test in
  `backend/tests/integration/signalement-diagnostic-content.test.ts`: trigger a known
  error and assert the row's `operation`, `detail`, and `firstSeenAt` together identify
  the failing operation and its cause without reproducing it. [Depends on T017]

**Checkpoint**: User Stories 1, 2, and 3 are all independently functional.

---

## Phase 6: User Story 4 - Dégradation de performance (Priority: P4)

**Goal**: Detect when a key operation becomes abnormally slow relative to its own usual
behavior, not a single fixed threshold.

**Independent Test**: In a test environment, establish a route's normal-latency baseline,
then send one request well past the degradation threshold, and verify a `signalements`
row is created for that route.

- [X] T020 [US4] In `backend/src/modules/observability/performance-baseline.ts`,
  implement an in-memory rolling window of the last 50 request durations per route, and a
  `isDegraded(route, durationMs)` check: flagged only when `durationMs` exceeds both 3×
  the route's rolling median AND an absolute floor of 1000 ms (research.md Decision 5).
- [X] T021 [US4] Add a timing Express middleware (mounted ahead of the existing routers),
  recording each request's duration via `res.on("finish")`, calling `isDegraded` (T020),
  and on a positive result calling `captureSignalement` with `severity: "performance"`
  (data-model.md's `Signalement.severity`) and `operation` set to the route
  (`Signalement.operation`). **Implementation note**: added in `backend/src/app.ts`
  (where the routers are actually mounted — `server.ts` only calls `createApp()` and
  `app.listen`), right after the session middleware. Captures the normalized route
  (uuid segments replaced with `:id`) into a local variable before calling `next()`, not
  inside the `finish` callback — Express resets `req.path` once routing unwinds past this
  middleware (same cause as T016's `req.params` fix), so reading it lazily in `finish`
  would see the outer `"/"` instead of the real route. [Depends on T020, T003]
- [X] T022 [P] [US4] Unit tests in `backend/tests/unit/performance-baseline.test.ts`:
  a duration below both thresholds is not flagged; one above both is flagged; one above
  the relative threshold but below the 1000 ms floor is not flagged. [Depends on T020]
- [X] T023 [P] [US4] Integration test in
  `backend/tests/integration/performance-degradation-signalement.test.ts`: seed ~50
  normal-latency requests to one route, send one request far past both thresholds, assert
  a `signalements` row with `severity = "performance"` for that route. [Depends on T021]

**Checkpoint**: All four user stories are independently functional.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Confirm the access-restriction requirement and consistency across stories

- [X] T024 [P] Run quickstart.md's Scenario 6 check: `grep -r "signalement" backend/src/modules`
  and confirm no match is inside a route handler reachable via `requireFoyerMember`/
  `requireFoyerAdmin` — only the capture call sites from T005/T010/T013/T016/T021 (FR-007:
  no foyer member may access observability data). Also confirm no deletion/pruning code
  touches the `signalements` table anywhere in `backend/src` (FR-008: retention is
  satisfied by never deleting, research.md Decision 7). Fix if anything leaked.
- [X] T025 [P] Review every `captureSignalement` call site (T005, T010, T013, T016, T021)
  for a consistent `operation` naming convention, so fingerprints group as intended across
  all four severities. **Found and fixed**: the `erreur` branch (T013) and the
  performance middleware (T021) both built `operation` from `req.path`, which contains
  the *actual* `:foyerId`/record id values — so the same bug on the same route would
  create a separate signalement per foyer/record instead of one grouped row, contradicting
  FR-003 ("toujours regroupée"). Fixed by adding `routeOperation(method, path)` to
  `signalements.service.ts`, which replaces every uuid path segment with `:id` before
  building the operation string, and using it at both call sites (and for
  `recordReference`'s own uuid scan in `errorHandler.ts`, to share one `UUID_PATTERN`
  instead of two copies of the same regex).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (T001's migration must exist) — BLOCKS all
  user stories
- **User Stories (Phase 3–6)**: All depend on Foundational (Phase 2) completion; may then
  proceed in parallel
- **Polish (Phase 7)**: Depends on all four user stories being complete

### User Story Dependencies

- **US1 (P1)**: Depends only on Foundational — no dependency on US2/US3/US4
- **US2 (P2)**: Depends only on Foundational — independent of US1/US3/US4
- **US3 (P3)**: Depends only on Foundational (extends the same `errorHandler` capture
  call that US1/US2 also touch, but each story's own test is independently verifiable)
- **US4 (P4)**: Depends only on Foundational — independent of US1/US2/US3

### Within Each User Story

- Unit tests before/alongside the implementation they cover (T011 after T008/T009; T022
  before T021's integration test T023)
- Model/library pieces (T007) before the code that throws/uses them (T008–T010)

### Parallel Opportunities

- T001 and T002 can run in parallel (different files)
- T006 can run as soon as T003/T004 land
- T007, and independently T008 and T009 (different files, both only depend on T007), can
  run in parallel
- Once Foundational (Phase 2) is done, US1, US2, US3, and US4 can be staffed and built in
  parallel by different people
- All integration tests across stories (T012, T014, T015, T018, T019, T023) are separate
  files and can run in parallel once their respective implementation tasks land

---

## Parallel Example: User Story 1

```bash
# After T007 lands, run both calculation-boundary tasks together:
Task: "Add finite-integer assertion to computeMonthlyOverview in backend/src/modules/dashboard/dashboard.service.ts"
Task: "Add finite-integer assertion to generateDueTransactions in backend/src/modules/recurring-rules/generation.service.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational — generic capture + grouping works
3. Complete Phase 3: User Story 1 — financial-calculation failures are distinguished
4. **STOP and VALIDATE**: run quickstart.md Scenario 2 independently
5. Deploy/demo if ready — this alone covers the single most critical category

### Incremental Delivery

1. Setup + Foundational → generic error capture/grouping ready
2. Add US1 → validate (quickstart Scenario 2) → deploy (MVP)
3. Add US2 → validate (quickstart Scenario 1 + 5) → deploy
4. Add US3 → validate (quickstart Scenario 4) → deploy
5. Add US4 → validate (quickstart Scenario 3) → deploy
6. Polish (Phase 7) → validate quickstart Scenario 6 → done

---

## Notes

- No `contracts/` and no frontend tasks: this feature introduces no external interface
  (research.md Decision 6, plan.md Structure Decision).
- `[P]` tasks touch different files and have no unmet dependency within the phase.
- Every `Signalement` field (data-model.md) is cited in at least one task above:
  `severity` (T001, T010, T021), `fingerprint` (T001, T003), `operation` (T001, T010,
  T021), `detail` (T001, T017), `foyerId` (T001, T013, T016), `recordReference` (T001,
  T016), `occurrenceCount` (T001, T003, T006), `firstSeenAt` (T001, T003, T006),
  `lastSeenAt` (T001, T003). (T005, T008, T009, T018, T019 also touch these fields but set
  or assert bare values without citing `data-model.md` — not counted as citations.)
