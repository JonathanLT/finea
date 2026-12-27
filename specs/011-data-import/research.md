# Research: Import Existing Financial Data

No items in Technical Context were marked NEEDS CLARIFICATION — this feature extends the
existing Finéa stack (Node/TypeScript/Express/Prisma/PostgreSQL backend, React/Vite/
Tailwind frontend) rather than introducing a new one. The decisions below cover the
technical choices specific to this feature's domain: CSV parsing, stateless preview/
confirm, upload transport, recurring-pattern detection, duplicate detection, and undo.

## 1. CSV parsing library

**Decision**: Add `csv-parse` (the `sync` entry point) as a new backend dependency, rather
than hand-rolling a parser.

**Rationale**: Constitution Principle I requires deterministic, auditable handling of
financial data. Real bank/spreadsheet CSV exports routinely quote fields containing commas
(e.g., a merchant name like `"Carrefour, Lyon"`) or escaped quotes; a naive `split(',')`
silently misparses these — exactly the kind of silent corruption Principle I and FR-005
(never guess, never silently drop) rule out. `csv-parse` is a well-established, zero-
runtime-dependency RFC 4180 parser with a synchronous API that fits a single-request
preview/confirm cycle without adding async complexity.

**Alternatives considered**:
- Hand-rolled `split(',')` parser: rejected — breaks on quoted fields, which real exports
  use.
- A full "smart" import SDK (auto-detecting delimiters, encodings, etc.): rejected as
  over-scoped; the spec's Assumptions fix the format to CSV, so only RFC 4180 parsing is
  needed.

## 2. Stateless preview/confirm (no server-side pending-import storage)

**Decision**: `POST /imports/preview` and `POST /imports/confirm` each take the full CSV
text in the request body and independently re-parse/re-detect from scratch. No "pending
import" record is written to the database or a temp file between the two calls; the
frontend simply resubmits the same CSV text to confirm.

**Rationale**: FR-003 requires that cancelling a preview leave no trace, and FR-015 requires
the uploaded file to be gone the moment the import is confirmed or cancelled. A stateless
design satisfies both trivially — there is never anything to clean up, because nothing is
stored beyond the lifetime of a single request. It also directly covers the edge case
"starting a new import discards an unconfirmed earlier one": there is no earlier one to
discard, since nothing persisted it. This matches Constitution V (avoid machinery the
feature doesn't need).

**Alternatives considered**:
- A `PendingImport` table holding the parsed rows between preview and confirm, referenced
  by an id: rejected — adds a new table, a cleanup/expiry job, and a cancellation code path,
  all to save re-parsing a file that, per FR-010, is capped at 10 MB and processes in a
  single request either way.
- Storing the uploaded file temporarily on disk: rejected outright by FR-015.

## 3. Upload transport

**Decision**: The frontend reads the selected file into a string with the browser's native
`File.text()` and sends it as a normal JSON body: `{ fileName: string, csv: string }`. The
two import routes use a route-scoped `express.json({ limit: "15mb" })` (instead of the
app-wide default) to admit a 10 MB CSV string plus JSON-escaping and envelope overhead; the
actual FR-010 10 MB ceiling is enforced explicitly in `imports.service.ts` by measuring the
decoded CSV's byte length, so the limit is reported as the spec's own friendly "file too
large" message rather than Express's generic body-size error.

**Rationale**: The existing backend has no multipart/form-data support (no `multer` or
similar) and nothing else in this feature needs one — avoiding that dependency keeps the
change small (Constitution V) and matches `ponytail`'s "already available on the platform"
preference, since every supported browser has had `File.text()` for years.

**Alternatives considered**:
- `multipart/form-data` via `multer`: rejected — a new dependency and parsing path for a
  single string field that JSON already carries natively.
- Raising the app-wide `express.json()` limit: rejected — every other endpoint would accept
  oversized bodies for no reason; a route-scoped limit keeps the change local to this
  feature.

## 4. Recurring-pattern detection reuses `stepOccurrence`

**Decision**: `recurring-detection.ts` groups validated rows by `(type, category,
amountCents)`, sorts each group by date, and reuses the existing
`recurring-rules/occurrence-dates.ts`'s `stepOccurrence(date, frequency)` to test whether
consecutive dates are exactly one weekly/monthly/yearly step apart, for each of the three
frequencies. A group qualifies (FR-011) once at least three consecutive rows match one
frequency's stepping exactly (Assumptions).

**Rationale**: `stepOccurrence` already encodes the system's one definition of "the next
occurrence" (including its month-end clamping, e.g. Jan 31 → Feb 28/29) and is the same
function the generation engine uses going forward. Reusing it guarantees a detected import
pattern and a hand-created recurring rule behave identically — duplicating that date math
in the import module would risk the two silently disagreeing on an edge case.

**Alternatives considered**:
- A fuzzy/statistical recurrence detector (tolerating small date drift): rejected — the
  spec's Assumptions define an exact-interval match, and fuzziness would make results
  unpredictable and hard to test.
- A new, import-specific stepping function: rejected as needless duplication of
  `stepOccurrence`.

**Update 2026-12-25** (024): a file prepared by hand still needs exact dates. In a bank statement,
where weekends move them, a step may be off by four days, or one for a weekly series. In both, only
the last run of rows counts, and only if the file does not go on without it.

**Update 2026-12-28**: salaries vary from month to month, so those that no fixed amount explains
are grouped by label. Not in the preview of a statement, whose categories are still being chosen:
the recurring transactions page suggests them once imported.

**Update 2026-12-29**: exact dates found 2 of the 33 fixed charges and salaries of a real household
file. A prepared file is now read by label first: once in each calendar month, whatever the day
(weekends, or a month without dates that all fall on the 1st), within 10 % of the usual
amount (25 % took a hairdresser for a fixed charge). Then by label and amount, for a label with several commitments, unless it goes on at
another amount. The category and amount on exact dates only come last. This finds 26 of the 33; the
others skip months or vary too much. The suggestions page follows the same rule.

## 5. A detected pattern becomes a real `RecurringRule`

**Decision**: When a group is accepted (not declined, FR-011), `imports.service.ts` creates
one real `RecurringRule` row (`startDate` = the group's earliest date, `frequency` as
detected, `lastGeneratedUntil` = the group's latest imported date) and inserts the group's
already-known historical occurrences directly as `Transaction` rows with `recurringRuleId`
set to that rule — the exact shape `generateDueTransactions` (recurring-rules/
generation.service.ts) would have produced had the rule existed all along. No import-only
generation logic is written; the existing, unchanged `generateDueTransactionsForFoyer` job
picks up the next occurrence after `lastGeneratedUntil` on its own.

**Update 2026-12-29**: for a file that a member prepared, `lastGeneratedUntil` is the last due date up
to today, so that the balance stays the file's. A bank statement still lets the rule catch up: the
next one recognizes what the rule recorded (024).

**Rationale**: Constitution II and SC-004 require imported data to be indistinguishable
from data the system would have produced itself. Making the import module responsible for
only the *historical* catch-up, and leaving all *future* generation to the existing engine,
means there is exactly one piece of code in the whole app that ever decides "what's the
next occurrence" — the generation engine — never two competing implementations.

**Alternatives considered**:
- Tagging transactions with an import-only "detected pattern" marker without a real
  `RecurringRule`: rejected — violates SC-004 (a household creating a genuinely identical
  pattern by hand would get a real rule; an imported one must too) and leaves the pattern
  unable to continue into the future on its own.

## 6. Duplicate detection: exact match, in-memory

**Decision**: Per FR-013 (resolved by clarification), a row is a likely duplicate if its
`(type, amountCents, date, note)` tuple — deliberately excluding `category`, matching the
clarified FR-013 wording exactly — matches an existing `Transaction` already in the foyer
that no earlier row of the file matched (amended 2026-12-28: identical rows within a file
are separate purchases, as in 024). The service fetches the
foyer's existing transactions once, scoped to the date range the file spans
(`date BETWEEN minDate AND maxDate`), counts them in memory by that tuple, and uses up
one of them per matching row while walking the parsed rows in order.

**Rationale**: One bounded query plus an in-memory pass over at most ~a few thousand rows
(FR-010's 10 MB ceiling) is simple and fast enough to run inside a single preview/confirm
request, with no new index or background job. Exact-match was the explicit, clarified
choice over fuzzy matching, which keeps the rule simple to state, test, and explain to a
user (SC-002).

**Alternatives considered**: Fuzzy/approximate matching (e.g., within a day, within a few
cents): explicitly rejected during clarification in favor of exact match plus the undo
safety net (FR-007).

## 7. Named savings-goal rows use the goal/entry models directly, not the epargne auto-link

**Decision**: A row that names a savings goal (FR-012) always creates its backing
`Transaction` first, then a `GoalEntry` with `sourceTransactionId` set to it — the same
shape `savings-link.service.ts`'s `link()` produces for a manually-entered "Épargne"
expense — but driven directly by the file's named goal, found or created by case-
insensitive name match in the foyer (Assumptions), rather than by the existing automatic
default-goal link. When a named-goal row's category is also `epargne`/`expense`, the
explicit name wins and the automatic default-goal `link()` is simply never called for that
row (it already has its one allowed `GoalEntry`, which is `@unique` per transaction). A row
that is an `epargne` expense but names no goal is created exactly like a manually entered
one, including the automatic default-goal `link()` call.

**Rationale**: FR-012 is a distinct, additive capability — targeting a goal named in the
file, not necessarily the foyer's default goal — so it is modeled as a direct `GoalEntry`
creation rather than repurposing `savings-link.service.ts`'s category-triggered, default-
goal-only mechanism. Keeping the two paths separate (direct creation here; unchanged
automatic link for the ordinary case) avoids adding a "which goal" parameter to a function
whose entire contract today is "the foyer's default goal."

**Alternatives considered**: Extending `link()` to accept an explicit goal id: rejected —
would change an existing, already-tested function's contract for a need this feature can
satisfy with a direct `prisma.goalEntry.create` instead.

## 8. Undo: delete batch-linked rows, let existing cascades do the rest

**Decision**: Undoing an `ImportBatch` deletes every `Transaction` and `RecurringRule` row
with that batch's id (two `deleteMany` calls in one `prisma.$transaction`), bumps the
`version` of every `SavingsGoal` that had a linked `GoalEntry` among the deleted
transactions (mirroring `deleteTransaction`'s existing convention), and sets
`ImportBatch.undoneAt`. It does **not** separately delete `GoalEntry` rows: the existing
`sourceTransactionId` FK's `onDelete: Cascade` already removes each deleted transaction's
linked goal entry, whether that entry was created by this import (FR-012) or added later
by any member (the FR-007 warning case). Before deleting, the service counts transactions
in the batch with `version > 1` (edited since import) or `verified: true`, and any with a
linked `GoalEntry`, to build the warning payload FR-007 requires; the actual deletion
proceeds only once the admin has confirmed past that warning.

**Rationale**: Reusing the schema's existing cascade (already relied on by
`deleteTransaction`) means the undo logic never has to re-derive "which goal entries came
from this import" — every linked entry on a transaction being deleted is, by definition,
something the undo must remove, regardless of its provenance. This keeps undo's own code to
two bulk deletes plus the version bump, with no new relation needed on `GoalEntry` at all.

**Alternatives considered**: Adding an `importBatchId` column to `GoalEntry` as well, to
query "entries this batch created" directly: rejected as redundant — every import-created
`GoalEntry` is reachable via `sourceTransactionId → Transaction.importBatchId`, and the
undo operation never needs to distinguish an import-created entry from a later manual one,
since both are removed the same way (cascade on the transaction's deletion).

## 9. Admin authority for undo matches the existing pattern

**Decision**: Any of the foyer's admins — not only the one who ran the import — may undo it
(FR-007), enforced by the existing `requireFoyerAdmin` middleware with no new role concept.

**Rationale**: Matches how admin authority already works elsewhere in the app (e.g., any
admin can cancel any invitation, not only the one who sent it) — no new decision needed
beyond reusing the existing middleware unchanged.
