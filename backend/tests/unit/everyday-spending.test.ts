import { describe, expect, it } from "vitest";
import {
  estimateEverydaySpending,
  monthCategoryKey
} from "../../src/modules/dashboard/everyday-spending.js";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
/** { "2026-09": { alimentation: 60000 } } */
const cents = (months: Record<string, Record<string, number>>) =>
  new Map(
    Object.entries(months).flatMap(([month, categories]) =>
      Object.entries(categories).map(([category, amount]) => [
        monthCategoryKey(month, category),
        amount
      ])
    )
  );
const estimate = (given: Partial<Parameters<typeof estimateEverydaySpending>[0]>) =>
  estimateEverydaySpending({
    categories: ["alimentation", "transport", "loisirs", "sante", "shopping"],
    today: day("2026-12-10"),
    lastMonth: "2026-12",
    firstDate: day("2026-01-01"),
    budgets: new Map(),
    spent: new Map(),
    upcoming: new Map(),
    ...given
  });
const AUTUMN = {
  "2026-09": { alimentation: 60000 },
  "2026-10": { alimentation: 56000 },
  "2026-11": { alimentation: 64000 }
};

describe("estimateEverydaySpending (026)", () => {
  it("takes what is recorded and still to come off the usual month (US1, scenario 1)", () => {
    expect(
      estimate({
        spent: cents({ ...AUTUMN, "2026-12": { alimentation: 25000 } }),
        upcoming: cents({ "2026-12": { alimentation: 4000 } })
      })
    ).toEqual([
      { category: "alimentation", source: "history", referenceCents: 60000, estimatedCents: 31000 }
    ]);
  });

  it("never counts more than the days that are left (US1, scenario 2)", () => {
    const [food] = estimate({
      today: day("2026-12-31"),
      spent: cents({ ...AUTUMN, "2026-12": { alimentation: 45000 } })
    });
    expect(food.estimatedCents).toBe(1935);
  });

  it("follows the budget rather than the past (US1, scenario 3)", () => {
    expect(
      estimate({
        today: day("2026-12-01"),
        budgets: new Map([["alimentation", 50000]]),
        spent: cents(AUTUMN)
      })
    ).toEqual([
      { category: "alimentation", source: "budget", referenceCents: 50000, estimatedCents: 50000 }
    ]);
  });

  it("expects nothing more once exceeded, without lowering the others (US1, scenario 4)", () => {
    const found = estimate({
      budgets: new Map([
        ["alimentation", 60000],
        ["loisirs", 3100]
      ]),
      spent: cents({ "2026-12": { alimentation: 70000 } })
    });
    expect(found.map((c) => [c.category, c.estimatedCents])).toEqual([
      ["alimentation", 0],
      ["loisirs", 2200]
    ]);
  });

  it("adds up every month until the one asked for (US1, scenario 5)", () => {
    const [food] = estimate({
      today: day("2026-12-31"),
      lastMonth: "2027-02",
      spent: cents({ ...AUTUMN, "2027-01": { alimentation: 10000 } }),
      upcoming: cents({ "2027-02": { alimentation: 5000 } })
    });
    expect(food.estimatedCents).toBe(1935 + 50000 + 55000);
  });

  it("takes the middle month, so that a one-off repair does not count (FR-003)", () => {
    const [transport] = estimate({
      today: day("2026-12-01"),
      spent: cents({
        "2026-09": { transport: 58129 },
        "2026-10": { transport: 13302 },
        "2026-11": { transport: 12643 }
      })
    });
    expect(transport.referenceCents).toBe(13302);
  });

  it("counts a month without any expense as zero (FR-003)", () => {
    expect(estimate({ spent: cents({ "2026-10": { shopping: 9000 } }) })).toEqual([]);
  });

  it.each([
    ["2026-10-01", 60000], // the average of two months
    ["2026-10-02", 64000], // October is not a whole month
    ["2026-11-02", undefined],
    [null, undefined]
  ])("with a first transaction on %s, the reference is %s (FR-004)", (first, reference) => {
    const [food] = estimate({ firstDate: first ? day(first) : null, spent: cents(AUTUMN) });
    expect(food?.referenceCents).toBe(reference);
  });

  it("rounds each amount to the nearest cent (FR-006)", () => {
    const [food] = estimate({
      today: day("2027-02-28"),
      lastMonth: "2027-02",
      firstDate: day("2026-12-05"),
      spent: cents({ "2027-01": { alimentation: 1001 } })
    });
    expect(food.estimatedCents).toBe(36); // 1001 / 28 = 35.75
    const [average] = estimate({
      firstDate: day("2026-10-01"),
      spent: cents({ "2026-10": { sante: 100 }, "2026-11": { sante: 101 } })
    });
    expect(average.referenceCents).toBe(101);
  });

  it("leaves out savings and incomes (FR-002)", () => {
    const every = { epargne: 100000, salaire: 200000 };
    expect(
      estimate({ spent: cents({ "2026-09": every, "2026-10": every, "2026-11": every }) })
    ).toEqual([]);
  });
});
