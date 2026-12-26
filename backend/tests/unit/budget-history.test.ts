import { describe, expect, it } from "vitest";
import { budgetsAt, carriedCents } from "../../src/modules/budgets/budget-history.js";

const month = (iso: string) => new Date(`${iso}-01`);
const row = (start: string, amountCents: number | null, carryOver = false) => ({
  category: "loisirs",
  startMonth: month(start),
  amountCents,
  carryOver
});

describe("budgetsAt (037)", () => {
  it("gives the latest amount set by then, and none before the first or once removed", () => {
    const rows = [row("2026-10", 10000), row("2026-12", 12000), row("2027-02", null)];
    const at = (iso: string) => budgetsAt(rows, month(iso)).get("loisirs")?.amountCents;
    expect(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"].map(at)).toEqual([
      undefined,
      10000,
      10000,
      12000,
      12000,
      undefined
    ]);
  });
});

describe("carriedCents (037)", () => {
  const spent: Record<string, number> = { "2026-09": 3000, "2026-10": 15000, "2026-11": 20000 };
  const carried = (rows: ReturnType<typeof row>[], iso: string) =>
    carriedCents(rows, month(iso), (key) => spent[key] ?? 0);

  it("adds up what is left, never what was overspent", () => {
    const rows = [row("2026-09", 10000, true)];
    // 100 - 30 = 70; 170 - 150 = 20; 120 - 200 = nothing; then a whole month untouched.
    expect(
      ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01"].map((m) => carried(rows, m))
    ).toEqual([0, 7000, 2000, 0, 10000]);
  });

  it("follows a change of amount, and starts again after a pause", () => {
    const rows = [
      row("2026-08", 10000), // Not carried: August leaves nothing.
      row("2026-09", 5000, true), // Leaves 20.
      row("2026-10", 20000, true), // 220 - 150 = 70.
      row("2026-11", 90000), // Stopped.
      row("2026-12", 10000, true),
      row("2027-02", null)
    ];
    expect(
      ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"].map((m) =>
        carried(rows, m)
      )
    ).toEqual([0, 2000, 0, 0, 10000, 0]);
  });
});
