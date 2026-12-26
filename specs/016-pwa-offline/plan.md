# Implementation Plan: PWA et usage hors-ligne

**Branch**: `016-pwa-offline` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A manifest and icons make the app installable. `frontend/public/sw.js` keeps the app's files and
the last answers of the API, for when the network fails. New transactions wait in `localStorage`
until the server has them.

## Design Decisions

- **Network first, always**: a copy is served only when the server cannot be reached, or takes more
  than 8 seconds. A budget must never look up to date when it is not, so every copy carries an
  `X-Finea-Copy` header, which shows the "Vous êtes hors connexion" banner.
- **A 50-line service worker, no Workbox**: three rules (page, `/assets/`, `/api/`), no build step.
  The page itself gives it the list of its files, and removes the old ones after an update.
- **Private data**: the copies of answers are deleted when the sign-in page opens, so the next
  person to use the browser finds nothing.
- **Sent exactly once** (FR-008): the device chooses the transaction's UUID. The server ignores an
  id that it already has and answers as the first time, so a lost answer can be retried safely.
- **Refused entries stay visible**, with the reason, until the member deletes them. Nothing typed
  is lost silently.
- **Queue in `localStorage`**: a few small entries; IndexedDB would add an asynchronous store for
  nothing. Entries belong to the member who typed them and are only sent under their session.
- **Retry every 8 s** while offline or while an entry waits, in addition to the browser's `online`
  event, which says nothing about whether the server answers.
- **Not in development**: the service worker is only registered in the production build.
- **HTTPS**: browsers only allow service workers on HTTPS or `localhost`. Over plain HTTP the app
  works as before, without installation or offline use.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | An entry is recorded once and only once: tested on the server (same id sent four times at once, then again) and in the queue. |
| II. Real vs. Projected | Waiting entries are listed apart, "En attente d'envoi", and count in no balance until recorded. |
| III. Household & Member Integrity | Entries keep their member and foyer; the server checks the membership again when they arrive. |
| IV. Accessibility | The offline state is a text in a `role="status"`, with an icon. |
| V. Simplicity | Editing and deleting need a connection, and say so. |

**Result**: PASS.

## Tests

`backend/tests/integration/offline-entry-resend.test.ts`,
`frontend/tests/unit/pendingTransactions.test.ts`. The service worker itself was checked by hand, in
Chrome, on the production build: server stopped, page reloaded, entry typed, server restarted.
