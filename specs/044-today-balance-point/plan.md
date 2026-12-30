# Implementation Plan: Solde du jour sur le graphique

**Branch**: `044-today-balance-point` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

`BalanceChart.tsx` gains an optional `today`: where it falls on the axis, and the balance. The dashboard passes it
when the current month is on the chart. Frontend only: `currentBalanceCents` is already in the response.

## Design Decisions

- **Compared with the drawn line, not with a straight one**: the chart joins two months with a Bézier curve, which is
  up to a seventh of the gap away from the straight line. The curve's own height is computed (`curveShare` in
  `insights.ts`), so the color and the position cannot disagree (SC-002).
- **Rounded to the cent before comparing**: "equal" means that both displayed amounts are the same.
- **Tailwind's stock red-500, green-600 and white**, not the theme tokens, which change with the theme (FR-003). A
  dark ring keeps white visible on the light themes.
- **Selected by default**: its bubble is read without a gesture (SC-001), and at the end of a month the last point's
  bubble would otherwise cover it.
- **The Projections page passes nothing** and is unchanged.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | No balance or projection changes. The height of the line is tested against known values. |
| II. Real vs. Projected | The bubble says which amount is real and which is projected. |
| III. Household & Member Integrity | No new data nor request. |
| IV. Accessibility | A named button, reached with the keyboard, says above, below or equal. 3:1 contrast in every theme. |
| V. Simplicity | One point and one legend entry. No new dependency. |

**Result**: PASS.

## Tests

`BalanceChart.test.tsx`: the three colors with their names, the scale, no point without `today`. `Dashboard.test.tsx`:
the point is on the day, and absent from a past month. `themes.test.ts`: contrast. Then the browser.
