# Implementation Plan: Justificatifs de transaction

**Branch**: `015-transaction-receipts` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One table, `receipts`, whose primary key is the transaction, and
`PUT | GET | DELETE /api/foyers/:foyerId/transactions/:transactionId/receipt`. A dialog opened from
the transaction's menu shows, replaces and removes it.

## Design Decisions

- **Stored in PostgreSQL**: one backup holds everything, and `ON DELETE CASCADE` guarantees that no
  file outlives its transaction (FR-007, SC-003). Limit: the database, and its backups, grow with
  the photos. Move the bytes to object storage beyond a few gigabytes.
- **The type is read from the first bytes**, never from the name or the header sent by the browser,
  and the file is served with `nosniff`: a renamed HTML page cannot run in the member's session.
- **Raw body rather than a form**: `express.raw` with a 10 MB limit, so no upload dependency. A
  reverse proxy in front must accept bodies of that size.
- **`Cache-Control: no-store`**: a replaced receipt must not come back, nor stay on a shared
  computer. Receipts are therefore not available offline (016).
- **The transaction's version does not change**: adding a receipt must not refuse the edit that
  another member is making.
- **The bytes stay out of the lists**: these only say whether there is a receipt.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Amounts are untouched. A receipt adds evidence to a recorded transaction. |
| II. Real vs. Projected | Only a recorded transaction can have one. |
| III. Household & Member Integrity | Members only, through a transaction of the same foyer. |
| IV. Accessibility | Text buttons, visible paperclip and label on the row, errors that name the formats and the size. |
| V. Simplicity | One file per transaction, one dialog. |

**Result**: PASS.

## Tests

`backend/tests/integration/transaction-receipts.test.ts`.
