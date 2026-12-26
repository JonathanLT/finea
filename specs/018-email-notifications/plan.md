# Implementation Plan: Notifications par e-mail

**Branch**: `018-email-notifications` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One backend module, `modules/notifications`, run by `server.ts` at startup and then every hour.
It reads the alerts of 012 and the figures of the dashboard, and sends through the existing
`emailSender`. Three booleans on `User`, one table (`sent_notifications`), one settings card.

## Design Decisions

- **Scheduling**: `setInterval`, no cron dependency nor job queue. A run finds what is due and not
  sent yet, so it can happen at any time, any number of times.
- **Once only**: each email has a stable key (`budget:loisirs:2026-12:exceeded`,
  `upcoming:2026-12-21`, `monthly:2026-11`), inserted in `sent_notifications` before sending.
  Whoever inserts the row sends the email; a failure deletes the row, and the next run retries.
  A crash between the two loses that one email, which is better than sending it twice.
- **Alerts moved to the server**: `computeAlerts` now lives in `modules/alerts` and words its
  labels, so that the bell, the dashboard and the emails always say the same thing.
- **Failures**: recorded as a `Signalement` (017). A member who is waiting for the email (test,
  invitation) also gets a 502 with an explanation; SMTP timeouts are 10 s instead of 2 minutes.
- **Layout**: `lib/emailLayout.ts` renders HTML with inline styles and its text version. Every
  value is escaped. The invitation email uses it too.
- **Local development**: emails go to Mailpit; nothing leaves the machine.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No new calculation: the figures come from the dashboard and budget services, tested there. |
| II. Real vs. Projected | The monthly summary only holds recorded amounts; the weekly one says "prévu". |
| III. Household & Member Integrity | Memberships are read at each run: someone who left a foyer gets nothing more about it. |
| IV. Accessibility | Heading, plain sentences and a text version; no information by colour. |
| V. Simplicity | Nothing by default, no email without content, no reproach in the wording (docs/DESIGN.md §14). |

**Result**: PASS.

## Tests

`backend/tests/integration/email-notifications.test.ts`, `backend/tests/unit/email-layout.test.ts`.
