import { describe, expect, it } from "vitest";
import { lowestPoint, projectDays } from "../../src/modules/dashboard/daily-projection.js";

const movement = (day: string, effectCents: number) => ({
  date: `2026-12-${day}`,
  category: "autre",
  note: null,
  effectCents
});
const december = (from: string, cents: number) => ({ from, to: "2026-12-31", cents });

/** The household of the spec's first story: 900 € on the 10th, rent on the 12th, pay on the 28th. */
const example = (estimatedCents: number) => ({
  from: "2026-12-10",
  to: "2026-12-31",
  balanceCents: 90000,
  movements: [movement("12", -80000), movement("28", 210000)],
  estimates: [december("2026-12-10", estimatedCents)]
});

describe("Balance day by day (047)", () => {
  it("finds the low point of the spec's example", () => {
    const days = projectDays(example(44000));
    const on = (day: string) => days.find(({ date }) => date.endsWith(day))!.balanceCents;
    expect(days).toHaveLength(22);
    expect([on("12"), on("27"), on("31")]).toEqual([4000, -26000, 176000]);
    expect(lowestPoint(90000, days)).toEqual({
      date: "2026-12-27",
      amountCents: -26000,
      projected: true
    });
    expect(days.at(-2)).toMatchObject({ certainCents: 220000, estimatedCents: 2000 });
  });

  it("finds another one without everyday spending, on its first day", () => {
    expect(lowestPoint(90000, projectDays(example(0)))).toEqual({
      date: "2026-12-12",
      amountCents: 10000,
      projected: true
    });
  });

  it.each([1, 7, 1001, 99999])("shares %i cents without losing or adding any", (cents) => {
    const days = projectDays({ ...example(cents), movements: [] });
    expect(days.at(-1)!.balanceCents).toBe(90000 - cents);
    const shares = days.map(({ estimatedCents }) => estimatedCents);
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
  });

  it("only counts the end of a day, whatever comes first in it", () => {
    const days = projectDays({
      ...example(0),
      movements: [movement("12", -100000), movement("12", 50000)]
    });
    expect(lowestPoint(90000, days)).toMatchObject({ amountCents: 40000 });
  });

  it("is today's balance when nothing lowers it", () => {
    const days = projectDays({ ...example(0), movements: [movement("20", 1)] });
    expect(lowestPoint(90000, days)).toEqual({
      date: "2026-12-10",
      amountCents: 90000,
      projected: false
    });
  });

  it("goes on into the next month, at the pace of that month", () => {
    const days = projectDays({
      from: "2027-02-27",
      to: "2027-03-06",
      balanceCents: 10000,
      movements: [],
      estimates: [
        { from: "2027-02-27", to: "2027-02-28", cents: 500 },
        { from: "2027-03-01", to: "2027-03-31", cents: 3100 }
      ]
    });
    expect(days.map(({ estimatedCents }) => estimatedCents)).toEqual([
      250, 250, 100, 100, 100, 100, 100, 100
    ]);
  });
});
