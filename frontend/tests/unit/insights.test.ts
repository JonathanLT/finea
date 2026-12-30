import { afterEach, describe, expect, it, vi } from "vitest";
import {
  axisTicks,
  categoryShares,
  curveShare,
  monthlyAverages,
  monthlyEffortCents,
  monthRemainderCents,
  percentChange
} from "../../src/lib/insights.js";
import type { MonthlyOverview } from "../../src/services/dashboardApi.js";
import type { RecurringRule } from "../../src/services/recurringRulesApi.js";

describe("categoryShares", () => {
  it("gives each category's part of the total, in the fixed category order", () => {
    expect(
      categoryShares([
        { category: "transport", amountCents: 7500 },
        { category: "logement", amountCents: 2500 }
      ])
    ).toEqual([
      { category: "logement", amountCents: 2500, percent: 25 },
      { category: "transport", amountCents: 7500, percent: 75 }
    ]);
    expect(categoryShares([])).toEqual([]);
  });

  it("keeps the categories that the foyer has deleted, last (032)", () => {
    const shares = categoryShares([
      { category: "deleted", amountCents: 1 },
      { category: "autre", amountCents: 1 }
    ]);
    expect(shares.map(({ category }) => category)).toEqual(["autre", "deleted"]);
  });
});

describe("monthRemainderCents", () => {
  it("adds upcoming incomes and removes upcoming expenses", () => {
    const overview = {
      recordedIncomeCents: 320000,
      recordedExpenseCents: 174125,
      upcomingOccurrences: [
        { type: "expense", amountCents: 1499 },
        { type: "income", amountCents: 5000 }
      ]
    } as MonthlyOverview;
    // As in a copy kept offline before everyday spending was estimated (026).
    expect(monthRemainderCents(overview)).toBe(149376);
    overview.everydaySpending = [
      { category: "loisirs", source: "budget", referenceCents: 9000, estimatedCents: 9000 },
      { category: "sante", source: "history", referenceCents: 5000, estimatedCents: 376 }
    ];
    expect(monthRemainderCents(overview)).toBe(140000);
  });
});

describe("monthlyAverages", () => {
  it("spreads weekly and yearly rules over the months, and leaves out those that ended", () => {
    const rule = (
      type: string,
      frequency: string,
      amountCents: number,
      nextOccurrenceDate: string | null = "2027-01-01"
    ) => ({ type, frequency, amountCents, nextOccurrenceDate }) as RecurringRule;
    expect(
      monthlyAverages([
        rule("income", "monthly", 200000),
        rule("expense", "monthly", 80000),
        rule("expense", "weekly", 1000),
        rule("expense", "yearly", 30000),
        rule("expense", "monthly", 99999, null)
      ])
    ).toEqual({ incomeCents: 200000, expenseCents: 80000 + 4333 + 2500 });
    expect(monthlyAverages([])).toEqual({ incomeCents: 0, expenseCents: 0 });
  });
});

describe("monthlyEffortCents", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    // [saved, target, date, expected] as seen on 25 December 2026.
    [40000, 100000, "2027-06-30", 10000],
    [0, 100000, "2027-03-01", 33334],
    [0, 100000, "2026-12-31", 100000],
    [0, 100000, "2026-12-25", 100000],
    [0, 100000, "2026-12-24", null],
    [100000, 100000, "2027-06-30", null],
    [0, 100000, null, null],
    [5000, null, "2027-06-30", null]
  ])("with %s of %s by %s, asks for %s a month", (saved, target, targetDate, expected) => {
    vi.useFakeTimers({ now: new Date("2026-12-25T12:00:00") });
    expect(
      monthlyEffortCents({ savedAmountCents: saved, targetAmountCents: target, targetDate })
    ).toBe(expected);
  });
});

describe("percentChange", () => {
  it("rounds, keeps the sign, and refuses to compare with zero", () => {
    expect(percentChange(105, 100)).toBe(5);
    expect(percentChange(92, 100)).toBe(-8);
    expect(percentChange(100, 0)).toBeNull();
  });
});

describe("curveShare", () => {
  // Points of the curve itself, C.5 0 .5 1 1 1, at t = 0, 0.25, 0.5 and 1.
  it.each([
    [0, 0],
    [0.296875, 0.15625],
    [0.5, 0.5],
    [1, 1]
  ])("at %d of the way, has done %d of the change", (fraction, share) => {
    expect(curveShare(fraction)).toBeCloseTo(share, 10);
  });
});

describe("axisTicks", () => {
  it.each([[[245875, 273150]], [[-30000, 12000]], [[0, 0]], [[-5000]], [[1]]])(
    "covers %j and zero",
    (values) => {
      const ticks = axisTicks(values);
      expect(ticks[0]).toBeLessThanOrEqual(Math.min(0, ...values));
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(Math.max(0, ...values));
      expect(ticks.some((t) => t === 0)).toBe(true);
      expect(ticks.every((t) => t % 100 === 0)).toBe(true);
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.length).toBeLessThan(8);
    }
  );
});
