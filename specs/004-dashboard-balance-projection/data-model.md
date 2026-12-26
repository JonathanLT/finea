# Data Model: Dashboard & Balance Projection

No new Prisma model, column, or migration. This feature reads the existing `Transaction` and
`RecurringRule` tables (both defined in Recurring Transactions' `schema.prisma`) and returns two
**derived, never-persisted** shapes.

## Entities

### MonthlyOverview (derived)

| Field | Type | Computation |
|---|---|---|
| `month` | `string` (`YYYY-MM`) | The viewed month; defaults to today's month. |
| `isPastMonth` | `boolean` | `true` when the viewed month's last day is before today. |
| `currentBalanceCents` | `integer` | Sum of `amountCents` (income `+`, expense `-`) over every `Transaction` of the foyer dated `<= today`. Independent of the viewed month — this is always "right now." |
| `recordedIncomeCents` | `integer` | Sum of income `Transaction.amountCents` for the foyer dated within the viewed month. |
| `recordedExpenseCents` | `integer` | Sum of expense `Transaction.amountCents` for the foyer dated within the viewed month. |
| `endOfMonthBalanceCents` | `integer` | See Computation Algorithm step 6/7 below. |
| `endOfMonthBalanceIsProjected` | `boolean` | `false` for a past month (FR-009); `true` for the current or a future month (FR-010). |
| `upcomingOccurrences` | `ProjectedOccurrence[]` | Empty for a past month; otherwise every occurrence due within the viewed month that is not yet a real transaction (FR-006). |

### ProjectedOccurrence (derived)

Mirrors the `RecurringRule` it comes from; never written to `Transaction`.

| Field | Type | Source |
|---|---|---|
| `recurringRuleId` | `string` (uuid) | The rule whose cursor produced this date. |
| `date` | `string` (`YYYY-MM-DD`) | Computed by `stepOccurrence`/`collectDueOccurrences` (reused from `occurrence-dates.ts`, see research.md #3). |
| `type` | `TransactionType` | Copied from the rule. |
| `category` | `TransactionCategory` | Copied from the rule. |
| `amountCents` | `integer` | Copied from the rule. |

## Computation Algorithm

Executed on every `GET /foyers/{foyerId}/dashboard` call, in this order:

1. **Catch-up generation (FR-013)**: call `generateDueTransactionsForFoyer(foyerId, today)` —
   reused unchanged from Recurring Transactions. This can create real `Transaction` rows for
   occurrences already due; it never looks past `today`.
2. **Current balance**: sum `amountCents` (signed by `type`) over every `Transaction` of the
   foyer with `date <= today`.
3. **Resolve the viewed month**: parse the `month` query parameter (default: today's `YYYY-MM`);
   derive `monthStart` (day 1) and `monthEnd` (last calendar day).
4. **Recorded totals**: sum `amountCents` over `Transaction` rows of the foyer with
   `monthStart <= date <= monthEnd`, split by `type` into `recordedIncomeCents` /
   `recordedExpenseCents`.
5. **Classify the month**: `isPastMonth = monthEnd < today`.
6. **If past**: `endOfMonthBalanceCents` = sum of `amountCents` (signed) over every `Transaction`
   of the foyer with `date <= monthEnd` (the real, as-of-that-month's-end balance — FR-009).
   `endOfMonthBalanceIsProjected = false`; `upcomingOccurrences = []`.
7. **If current or future**: for every `active` `RecurringRule` of the foyer, step occurrences
   forward from `lastGeneratedUntil ?? startDate` (via `stepOccurrence`), collecting every date
   that is `> today` and `<= monthEnd` and (when the rule has one) `<= endDate`. Sum those
   occurrences' signed amounts into `projectedCents`.
   `endOfMonthBalanceCents = currentBalanceCents + projectedCents` (cumulative from today,
   per FR-003's resolved wording). `endOfMonthBalanceIsProjected = true`.
   `upcomingOccurrences` = the subset of those collected dates that fall within
   `[monthStart, monthEnd]` (i.e., not an earlier month passed through on the way to a
   further-future viewed month), each carrying its rule's `type`/`category`/`amountCents`.

This mirrors Recurring Transactions' own Generation Algorithm shape (`generation.service.ts`),
reusing the same per-rule stepping loop with a different upper bound (`monthEnd` instead of
`today`) and no writes.
