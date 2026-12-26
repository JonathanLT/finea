# Implementation Plan: Notifications sur téléphone

**Branch**: `038-push-notifications` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Web Push: the browser gives an address and two keys, kept in `push_subscriptions`; the server writes to
that address with `web-push`; `public/sw.js` shows the notification.

## Design Decisions

- **`web-push`, a new dependency**: the encryption (RFC 8291) and the signature (RFC 8292) are not
  something to write by hand.
- **Sent by `sendOnce`, right after the email**: same choices, same subject, never twice (FR-002). A
  push that fails is recorded and nothing else (FR-004); an address that no longer exists is deleted.
- **Only the subject is sent** (FR-003): the text already written for the email, without an amount.
- **Addresses are limited to the services of Chrome, Firefox, Safari and Edge** (FR-005): anyone signed in
  could otherwise make the server call any address.
- **No route to unsubscribe**: the browser ends the subscription, and the next push deletes the row. Only
  « déconnecter mes autres appareils » deletes them on the server: those browsers are out of reach.
- **Keys in the environment** (`VAPID_*`), like the other secrets. Empty: nothing is offered.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Nothing computed. |
| II. Real vs. Projected | The subject only says that something deserves attention. |
| III. Household & Member Integrity | A subscription belongs to a member, and goes with their account. |
| IV. Accessibility | A labelled checkbox; each refusal is explained in words. |
| V. Simplicity | One checkbox. One dependency, justified above. |

**Result**: PASS.

## Tests

`backend/tests/integration/push-notifications.test.ts`, `frontend/tests/unit/DeviceNotifications.test.tsx`,
and a real browser for `public/sw.js`.
