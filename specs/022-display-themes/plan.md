# Implementation Plan: Thèmes d'affichage

**Branch**: `022-display-themes` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The colours of `tailwind.config` became CSS variables, one block per theme in
`frontend/src/styles/themes.css`, chosen by `<html data-theme>`. No server change.

## Design Decisions

- **Same class names**: `bg-surface`, `text-ink`… keep their meaning, so components have no
  "dark:" variants and a new theme is one block of CSS.
- **Night blue stays the brand**: the sidebar and the sign-in band are dark in every theme (green
  in Forêt). Text uses `ink`, cards use `surface`, main buttons use `primary`.
- **No flash**: a short script in `index.html` sets the theme before the first paint;
  `lib/theme.ts` does the same afterwards.
- **`localStorage`**: a device setting, unlike the language, which the emails need.
- **Charts**: each theme has its own chart colours, checked for contrast and for the three common
  colour vision deficiencies. Green and red bars also have a label and a fixed order.
- **`tailwind.config.cjs`**: CommonJS, because Node caches a TypeScript module and the dev server
  then ignored every change to the configuration.

## Constitution Check

| Principle | Assessment |
|---|---|
| I to III | Not affected. |
| IV. Accessibility | `tests/unit/themes.test.ts` computes the contrast of every pair in use, in every theme. |
| V. Simplicity | Five radio buttons with a preview. docs/DESIGN.md §3.4 describes the themes. |

**Result**: PASS.

## Tests

`frontend/tests/unit/themes.test.ts`.
