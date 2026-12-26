# Implementation Plan: Contrôles automatiques

**Branch**: `030-release-checks` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

`npm run check` at the root runs `scripts/check.mjs`, which starts the existing commands of both sides at
the same time and prints those that fail.

## Design Decisions

- **A script rather than a task runner**: thirty lines, no dependency to install at the root.
- **All at once**: they share nothing but the processor, and the backend tests alone take most of it.
- **`npm audit` counts**: a known flaw must be seen before going online. It needs the network.

## Constitution Check

Principle I requires tests before a release: this makes them one command. The others are not concerned.
**Result**: PASS.

## Tests

By hand: a healthy project, then one error of each kind.
