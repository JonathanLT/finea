# Research: Transaction Tracking

No items in Technical Context were marked NEEDS CLARIFICATION — this feature extends the
existing Finéa stack (Node/TypeScript/Express/Prisma/PostgreSQL backend, React/Vite/Tailwind
frontend) rather than introducing a new one. The decisions below cover the technical choices
specific to this feature's domain: money representation, optimistic concurrency, and
category modeling.

## Monetary amount representation

**Decision**: Store every transaction amount as an integer number of centimes (`amountCents:
Int`, minimum 1), never a floating-point or decimal type.

**Rationale**: Constitution Principle I requires deterministic, auditable money math with
explicit rounding. Floating-point arithmetic (JS `number`, or a float/real SQL column)
introduces representation error (e.g., `0.1 + 0.2 !== 0.3`) that silently corrupts sums;
integer centimes make every operation (addition for later balance calculation, display
formatting) exact. The UI divides by 100 and formats with `Intl.NumberFormat('fr-FR', {
style: 'currency', currency: 'EUR' })` only at render time — the stored and transmitted
value stays an integer throughout the API and database.

**Alternatives considered**:
- Prisma `Decimal` (backed by Postgres `numeric`): exact, but forces every layer (API JSON,
  frontend arithmetic) to handle a non-native numeric type correctly; integer centimes get
  the same exactness with a plain `number`/`Int` everywhere.
- `float`/`double`: rejected outright — fails Constitution I's determinism requirement.

## Optimistic concurrency for edit/delete (FR-012)

**Decision**: Add an integer `version` column to `Transaction`, starting at 1 and
incremented by the server on every successful edit. The client sends back the `version` it
last read; `PATCH`/`DELETE` perform a conditional update (`UPDATE ... WHERE id = $1 AND
version = $2`) and return **409 Conflict** when zero rows match (meaning someone else
changed or deleted it since).

**Rationale**: FR-012 requires rejecting a stale write rather than silently overwriting a
newer change. A `version` column is simpler to reason about than comparing `updatedAt`
timestamps (which can collide at sub-millisecond resolution and require careful timezone/
precision handling), and Prisma's `updateMany`/`deleteMany` with a compound `where` clause
return an affected-row count that maps directly to "conflict or not" with no extra query.

**Alternatives considered**:
- Timestamp-based check (`WHERE updatedAt = $lastSeenUpdatedAt`): workable but more fragile
  (precision/serialization edge cases) for no benefit over a monotonic integer.
- Database-level row locking (`SELECT ... FOR UPDATE`) held across a request: unnecessary
  complexity for household-scale concurrent writes, and incompatible with a stateless
  request/response cycle without an explicit transaction spanning the user's "think time."

## Category modeling

**Decision**: A single Prisma enum `TransactionCategory` with the 8 fixed values from the
spec's Key Entities section (`LOGEMENT`, `ALIMENTATION`, `TRANSPORT`, `LOISIRS`, `SANTE`,
`AUTRE` for expenses; `SALAIRE`, `AUTRES_REVENUS` for income). The mapping from category to
its allowed transaction type is enforced in the zod request-validation schema (application
layer), not the database schema.

**Rationale**: Postgres/Prisma enums don't support a "this enum value is only valid when
another column has value X" constraint natively; doing that check in zod keeps the schema
simple while still making an invalid category/type combination a 400 at the API boundary,
before it reaches persistence. A single enum (vs. two separate per-type enums) keeps the
`Transaction.category` column a single typed field, simpler to query/filter (FR-005) than a
pair of nullable category columns.

**Alternatives considered**: A separate `Category` table (id, name, appliesToType) — more
"correct" relationally, but unnecessary complexity for a fixed, code-defined list with no
user-facing management UI in this feature (per spec Assumptions, custom categories are
out of scope); an enum is simpler and just as type-safe at compile time.
