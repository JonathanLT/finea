# Implementation Plan: Photo de profil Google

**Branch**: `040-google-profile-photo` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The ID token already carries `picture` (the `profile` scope is requested). Its URL is kept in
`User.pictureUrl`, refreshed at each sign-in, and shown by the one `Avatar` component.

## Design Decisions

- **The URL, not the image**: no storage, no proxy. The browser asks Google for it, without a referrer.
- **Content policy**: `img-src` also allows `https://*.googleusercontent.com`, where Google serves them.
- **Initials when the image fails**, in `Avatar`, so that every screen gets it.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No amount involved. |
| II. Real vs. Projected | Not involved. |
| III. Household & Member Integrity | Only in the profile and the members of one's own foyer. |
| IV. Accessibility | Decorative: the name is always written next to it. |
| V. Simplicity | One nullable column, no new route nor dependency. |

**Result**: PASS.

## Tests

`backend/tests/contract/auth.profile.test.ts`, `backend/tests/integration/delete-account.test.ts`,
`frontend/tests/unit/Avatar.test.tsx`.
