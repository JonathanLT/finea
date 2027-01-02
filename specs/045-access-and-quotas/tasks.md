# Tasks: Accès et quotas

Each story can be delivered alone. T001 comes first; T013 before T015.

## US1 - Choisir qui entre (P1)

- [X] T001 [US1] Test in `backend/tests/integration/sign-up.test.ts`: unknown, listed (capitals, spaces), invited, existing, expired invitation, setting absent in production and in development, `*` (FR-001 to FR-005)
- [X] T002 [US1] Check `SIGNUP_EMAILS` before creating an account in `backend/src/modules/auth/auth.service.ts`; let `acceptInvitation` through in `backend/src/modules/invitations/invitations.service.ts` (FR-001 to FR-004)
- [X] T003 [US1] Redirect the refusal in `backend/src/modules/auth/auth.routes.ts` and word it in `frontend/src/pages/AuthPage.tsx`, tested in `frontend/tests/unit/entry-pages.test.tsx` (FR-005, FR-018)
- [X] T004 [US1] Refuse a sixth household in `createFoyer` of `backend/src/modules/foyers/foyers.service.ts`, tested in `backend/tests/integration/create-foyer.test.ts` (FR-006)
- [X] T005 [US1] Warn at startup in `backend/src/server.ts`; add the setting to `docker-compose.yml`, `.env.example` and `backend/.env.example` (FR-002, FR-003)

## US2 - Ne pas servir à envoyer du courrier indésirable (P1)

- [X] T006 [US2] Add `InvitationSend` to `backend/prisma/schema.prisma` and write its migration by hand (FR-009)
- [X] T007 [US2] Test in `backend/tests/integration/invitation-limits.test.ts`: 11th of a member, 4th to an address, after a cancellation, after the foyer is deleted, 24 hours later, two at once (FR-007 to FR-010)
- [X] T008 [US2] Count and refuse in `createOrRefreshInvitation` (FR-007, FR-008, FR-010)
- [X] T009 [US2] Delete the rows older than 24 hours in the hourly tasks of `backend/src/server.ts`

## US3 - Ne pas remplir le disque (P2)

- [X] T010 [US3] Test in `backend/tests/integration/receipt-quota.test.ts`: over the foyer's quota, replacement, over the installation's with its incident, already over, two at once, another foyer's usage refused (FR-011 to FR-014)
- [X] T011 [US3] Check both quotas in `backend/src/modules/receipts/receipts.service.ts`; add the usage route to `receipts.routes.ts` (FR-011 to FR-014)
- [X] T012 [US3] Show the usage and its warning in a new `frontend/src/components/ReceiptUsage.tsx`, placed in `SettingsPage.tsx` and tested in `SettingsPage.test.tsx`; add the two settings to the files of T005 (FR-011, FR-012)

## US4 - Résister à un usage anormal (P3)

- [X] T013 [US4] Wait and send again after a short `Retry-After` in `frontend/src/services/apiClient.ts`, tested in `frontend/tests/unit/apiClient.test.ts` (FR-016)
- [X] T014 [US4] Test in `backend/tests/integration/request-limit.test.ts`: 601st request, another member on the same address, a visitor, `/api/health`, a large body from a visitor and from another foyer (FR-015, FR-017)
- [X] T015 [US4] Add the limiter to `backend/src/middleware/rateLimit.ts`; mount it and reorder the parsers in `backend/src/app.ts` (FR-015, FR-017)

## Finish

- [X] T016 Translate in `backend/src/locales/` and `frontend/src/locales/` (FR-018)
- [X] T017 Document the settings in `README.md`; add a clarification to specs 001, 010 and 015
- [X] T018 Run `npm run check`, then in the browser: a refused sign-in, an invitation, the usage, a bulk action on 1,000 transactions (FR-016)
