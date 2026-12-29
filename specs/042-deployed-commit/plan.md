# Implementation Plan: Commit déployé dans le menu

**Branch**: `042-deployed-commit` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

`frontend/vite.config.ts` reads the commit when it builds, and `Sidebar.tsx` shows it over the wave.

## Design Decisions

- **Read at build time**: the text always describes the code that it ships with. No API route, no setting.
- **From `.git/logs/HEAD`**: its last line names the current commit, on a branch or not. One file, and no `git`
  to install in the image. The rest of `.git` stays out of the Docker build: its `config` may hold a token.
- **Optional everywhere**: a copy sent with `rsync` has no `.git`, and a worktree has a file in its place. The
  build then goes on without a commit (FR-005).
- **`text-white`**: the only white that no theme redefines (`surface` changes).
- **In `Sidebar`, not in `Wave`**: the sign-in page uses the wave too, and shows nothing.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Not concerned. |
| II. Real vs. Projected | Not concerned. |
| III. Household & Member Integrity | Not concerned: no household data. |
| IV. Accessibility | **Exception**, see below. Nothing to reach with the keyboard. |
| V. Simplicity | One line of text, no new dependency. |

**Result**: PASS with one justified exception.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| White on the pale wave is far below the 4.5:1 of WCAG AA (IV) | The user asks for it, to half hide the text | A readable colour goes against the request. No member needs this text to use Finéa, and it stays real text: selectable, and read by screen readers |

## Tests

`frontend/tests/unit/Sidebar.test.tsx`; image built with and without `.git`; position in the browser, in each theme.
