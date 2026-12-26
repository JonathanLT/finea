# Phase 1 Data Model: Recurring Transactions

## RecurringRule (new)

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | Primary key. |
| `foyerId` | UUID (FK → Foyer) | Required. Cascade delete with the foyer (same as `Transaction.foyerId`). |
| `createdByUserId` | UUID (FK → User) | Required. Restrict delete (same as `Transaction.recordedByUserId`): a user cannot be deleted while they have created rules; per spec Assumptions, a departed member's rules keep generating and remain attributed to them. |
| `type` | `TransactionType` enum (reused from Transaction Tracking) | Required. `expense` or `income`. |
| `category` | `TransactionCategory` enum (reused from Transaction Tracking) | Required. Must belong to `type`'s allowed category set (same app-layer validation as `Transaction.category`, FR-001). |
| `amountCents` | Integer | Required, minimum 1 (FR-001). EUR minor units, matching `Transaction.amountCents`. |
| `frequency` | `RecurringFrequency` enum (new) | Required. `weekly`, `monthly`, or `yearly` (FR-001). |
| `startDate` | Date (no time component) | Required. Immutable after creation — not among the fields FR-007 allows editing. Anchors the day-of-week (weekly), day-of-month (monthly), or month-and-day (yearly) for every occurrence. |
| `endDate` | Date (no time component), nullable | Optional (FR-002). When set, no occurrence is generated for a date after it. |
| `note` | String, nullable | Optional free-text (FR-002). |
| `active` | Boolean | Default `true`. `false` means deactivated — stops generating further transactions (FR-008) until reactivated. |
| `lastGeneratedUntil` | Date (no time component), nullable | Internal cursor: the date of the most recent occurrence already generated as a transaction. `null` until the first generation pass. Not exposed as a user-facing field — "next occurrence" (FR-006) is derived from it, not stored separately. |
| `version` | Integer | Default `1`. Incremented on every successful edit/deactivate/reactivate (FR-013), same conditional-update pattern as `Transaction.version`. |
| `createdAt` | Timestamp | Default now. |
| `updatedAt` | Timestamp | Auto-updated on every change. |

## RecurringFrequency (new enum)

| Value | Meaning |
|---|---|
| `weekly` | Next occurrence is 7 days after the previous one. |
| `monthly` | Next occurrence is the same day-of-month one calendar month later, clamped to the last valid day of that month if it doesn't exist there (FR-012). |
| `yearly` | Next occurrence is the same month-and-day one calendar year later, clamped to Feb 28 if the rule's anchor is Feb 29 and the target year is not a leap year (FR-012). |

## Transaction (existing, from Transaction Tracking — one field added)

| Field | Type | Rules |
|---|---|---|
| `recurringRuleId` | UUID (FK → RecurringRule), nullable | `null` for a manually-recorded transaction (unchanged behavior). Set to the originating rule's id for a system-generated one. `onDelete: SetNull` — surviving the rule's deletion (FR-009). Combined with `date`, carries a unique constraint `(recurringRuleId, date)` that only has effect when `recurringRuleId` is not null (Postgres treats `NULL` values as distinct), preventing duplicate generation for the same occurrence (FR-004) without affecting manually-recorded transactions. |

No other `Transaction` field changes. A generated transaction is otherwise an ordinary
transaction in every respect (per spec Assumptions): same `foyerId`, `type`, `category`,
`amountCents`, `date`, `verified`, `version`; `recordedByUserId` is set to the rule's
`createdByUserId` at the moment of generation; filterable, editable, verifiable, and
deletable independently of the rule that generated it (editing or deleting a generated
transaction does not affect the rule, and vice versa).

## State Transitions

**RecurringRule.active**:

```
         deactivate (FR-008)
active  ───────────────────→  deactivated
   ↑                               │
   └───────────────────────────────┘
         reactivate (FR-008)
```

- `active`: generation runs for this rule on every catch-up pass.
- `deactivated`: generation is skipped for this rule; `lastGeneratedUntil` is left
  unchanged, so reactivating later resumes exactly where it left off — any occurrences that
  fell due while deactivated are **not** retroactively generated, since FR-008 only
  describes "resuming generation from that point forward."

**Edit / deactivate / reactivate / delete conflict check (FR-013)**, identical in shape to
Transaction Tracking's: every mutating request carries the caller's last-known `version`; a
conditional `updateMany`/`deleteMany` matching `{id, foyerId, version}` that affects zero
rows signals a stale write, and the API responds `409 Conflict` without applying the
change. A successful mutation increments `version`.

## Generation Algorithm (summary, for test design)

For each active `RecurringRule` touched by a catch-up pass, with `today` as the current
date:

1. `cursor = lastGeneratedUntil ?? (startDate − 1 period)`, so the first occurrence
   considered is always `startDate` itself.
2. Step `cursor` forward one occurrence at a time per `frequency`'s rule (§ RecurringFrequency
   above), collecting each stepped date that is `≤ today` and (if `endDate` is set) `≤
   endDate`, until the next step would exceed `today`.
3. Insert one `Transaction` per collected date via `createMany({ skipDuplicates: true })`,
   each with `recurringRuleId` set to this rule and `recordedByUserId` set to
   `createdByUserId`.
4. Set `lastGeneratedUntil` to the last collected date (or leave unchanged if none were
   due).

This is idempotent: a foyer with no due occurrences since the last pass does no inserts and
leaves `lastGeneratedUntil` unchanged.
