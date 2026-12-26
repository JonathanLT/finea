# Research: Filtered Row Count on Transaction Lists

## 1. A dedicated count endpoint, not a `total` field on the existing list response

**Decision**: Add `GET /foyers/{foyerId}/transactions/count` returning `{ count: number }`,
computed with `prisma.transaction.count()` over the same filters as the existing list
endpoint, rather than adding a `total` field to the existing `GET
/foyers/{foyerId}/transactions` response.

**Rationale**: `GET .../transactions` already has two callers with different needs:
`TransactionsList.tsx`'s paginated/infinite-scroll fetch (which deliberately avoids a `COUNT`
per page — its own code comment says so — to keep a history that only grows cheap to page
through) and `Dashboard.tsx`'s "dernières transactions" widget (a fixed small slice, no count
ever needed). Changing that endpoint's response shape would touch both callers for a need only
one of them has. A separate endpoint is purely additive: zero blast radius on `Dashboard.tsx`
or on the existing pagination.

**Alternatives considered**:
- Add `total` to the existing list response envelope (e.g. `{ items, total }`) — rejected:
  forces every existing caller to adapt to a new response shape, and reintroduces a count into
  the exact request the pagination design deliberately keeps cheap.
- Compute the count client-side from already-loaded rows — rejected by Clarification Q1: the
  count must stay exact for the whole filtered set, not just what has scrolled into view,
  which directly contradicts the documented reason the list paginates at all.

## 2. One shared filter-building helper between the list and the count

**Decision**: Extract the `where` object currently built inline inside `listTransactions`
(from `type`, `category`, `dateFrom`/`dateTo`, and `q`) into one `buildTransactionWhere(foyerId,
filters)` helper in `transactions.service.ts`, called by both `listTransactions` and the new
`countTransactions`.

**Rationale**: The list and the count must always agree on which rows match a given set of
filters — any future change to filtering (a new category, a different date-boundary rule) only
needs to change in one place to keep the two in sync. Duplicating the `where` object across two
functions is exactly the kind of drift risk this project avoids elsewhere via a single shared
primitive (e.g. `computeGoalSummary`).

**Alternatives considered**: Duplicating the filter object inline in a new `countTransactions`
— rejected: a silent "the count and the list disagree" bug becomes possible the next time
either filter list changes, for no benefit over one shared function.

## 3. Frontend reuses the existing filter-change effect, not a second one

**Decision**: In `TransactionsList.tsx`, fetch the count from the same `useEffect` that
already re-fetches the first page on `[foyer.id, type, category, dateFrom, dateTo,
debouncedQuery]`, as an additional request alongside the existing `fetchPage(0)` call.

**Rationale**: The component already has exactly one definition of "the current filters" (that
dependency array). A second effect with its own dependency list would risk the count and the
rows going out of sync if the two ever fire on different renders. Running both requests from
the same effect keeps "what filters are active right now" defined once.

**Alternatives considered**: Deriving the count from `items.length` plus `hasMore` — rejected
by Clarification Q1: the loaded-so-far count is exactly what the count must not be, since the
list intentionally under-loads via infinite scroll.

## 4. Own-action updates reuse the existing `reload()` path

**Decision**: The count re-fetches wherever `reload()` already re-fetches the first page
(after record/edit/delete/verify), as part of that same function, rather than through a new
change-notification mechanism.

**Rationale**: `reload()` is already the one place the component treats "the viewing member
just changed something" as a trigger to refresh what's on screen. Clarification Q2 scopes
count updates to the viewing member's own actions only — exactly `reload()`'s existing scope.
No new real-time or cross-member sync (polling, websockets) is introduced, consistent with the
rest of the app having none.

**Alternatives considered**: Optimistically incrementing/decrementing the displayed count
client-side on each mutation instead of re-fetching — rejected as an extra code path and a
second source of truth that could drift from the server, for a value cheap enough to simply
re-fetch alongside the rows that already get reloaded at the same moments.

## 5. A failed count fetch is omitted, not shown as zero or as an error

**Decision**: If the count request fails while the rows request succeeds, the page shows its
rows as normal with no count displayed — not `0`, not a second error banner.

**Rationale**: Matches the spec's edge case directly (a failed count must never show a wrong
number) and avoids competing with the page's existing single `role="alert"` error slot, which
is reserved today for failures that block the member's actual task (seeing/managing
transactions) — a missing count does not.

**Alternatives considered**: Reusing the existing error banner for a failed count fetch too —
rejected: conflates "the page is broken" with "one secondary figure is unavailable," a worse
signal to the member than simply omitting the figure.
