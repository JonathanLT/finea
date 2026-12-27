import { describe, expect, it } from "vitest";
import { detectRecurringGroups } from "../../src/modules/imports/recurring-detection.js";
import type { ParsedRow } from "../../src/modules/imports/csv-parser.js";

function row(rowNumber: number, date: string): ParsedRow {
  return {
    rowNumber,
    type: "expense",
    category: "logement",
    amountCents: 80000,
    date: new Date(date)
  };
}

describe("detectRecurringGroups (FR-011)", () => {
  it("qualifies a monthly group even across month-end clamping (Jan 31 -> Feb 28 -> Mar 28 -> Apr 28)", () => {
    const rows = [
      row(1, "2026-01-31"),
      row(2, "2026-02-28"),
      row(3, "2026-03-28"),
      row(4, "2026-04-28")
    ];
    const groups = detectRecurringGroups(rows);
    expect(groups).toEqual([
      expect.objectContaining({
        frequency: "monthly",
        rowNumbers: [1, 2, 3, 4],
        startDate: "2026-01-31",
        lastDate: "2026-04-28"
      })
    ]);
  });

  it("qualifies a month-end group that returns to the 31st (Jan 31 -> Feb 28 -> Mar 31 -> Apr 30)", () => {
    const rows = [
      row(1, "2026-01-31"),
      row(2, "2026-02-28"),
      row(3, "2026-03-31"),
      row(4, "2026-04-30")
    ];
    expect(detectRecurringGroups(rows)).toEqual([
      expect.objectContaining({
        frequency: "monthly",
        rowNumbers: [1, 2, 3, 4],
        lastDate: "2026-04-30"
      })
    ]);
  });

  it("does not qualify a group with only 2 consecutive matches", () => {
    const rows = [row(1, "2026-01-05"), row(2, "2026-02-05")];
    expect(detectRecurringGroups(rows)).toEqual([]);
  });

  it("qualifies a group at exactly 3 consecutive matches", () => {
    const rows = [row(1, "2026-01-05"), row(2, "2026-02-05"), row(3, "2026-03-05")];
    const groups = detectRecurringGroups(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0].rowNumbers).toEqual([1, 2, 3]);
  });

  it("does not offer a series that stopped before the end of the file", () => {
    const series = [row(1, "2026-01-05"), row(2, "2026-02-05"), row(3, "2026-03-05")];
    const later = { ...row(4, "2026-04-05"), amountCents: 100 };
    expect(detectRecurringGroups([...series, later])).toHaveLength(1);
    // Nothing on April 5, and the file goes on.
    const muchLater = { ...later, date: new Date("2026-04-06") };
    expect(detectRecurringGroups([...series, muchLater])).toEqual([]);
    // The row that shows it may be one that the foyer already has.
    expect(detectRecurringGroups(series, false, muchLater.date)).toEqual([]);
  });

  it("groups a salary that varies by its label, at its usual amount", () => {
    const pay = (rowNumber: number, date: string, amountCents: number, note = "Salaire A") => ({
      ...row(rowNumber, date),
      type: "income" as const,
      category: "salaire",
      amountCents,
      note
    });
    const varying = [
      pay(1, "2026-09-01", 242262),
      pay(2, "2026-10-01", 242433),
      pay(3, "2026-11-01", 580000),
      pay(4, "2026-12-01", 249214)
    ];
    const other = [9, 10, 11, 12].map((month, i) =>
      pay(5 + i, `2026-${String(month).padStart(2, "0")}-01`, 300000 + i, "Salaire B")
    );
    expect(detectRecurringGroups([...varying, ...other])).toMatchObject([
      { note: "Salaire A", amountCents: 249214, rowNumbers: [1, 2, 3, 4] },
      { note: "Salaire B", amountCents: 300002, rowNumbers: [5, 6, 7, 8] }
    ]);
    // Its categories are not final yet.
    expect(detectRecurringGroups(varying, true)).toEqual([]);
    // Two fixed salaries under one label stay two.
    const fixed = [9, 10, 11].flatMap((month, i) =>
      [200000, 150000].map((cents, j) =>
        pay(2 * i + j, `2026-${String(month).padStart(2, "0")}-01`, cents, "Salaire")
      )
    );
    expect(detectRecurringGroups(fixed).map((g) => g.amountCents)).toEqual([200000, 150000]);
    // Only salaries: other varying incomes and expenses are not a commitment.
    expect(
      detectRecurringGroups(varying.map((r) => ({ ...r, category: "autres_revenus" })))
    ).toEqual([]);
  });

  describe("fixed charges of a prepared file", () => {
    const charge = (rowNumber: number, date: string, amountCents: number, note: string) => ({
      ...row(rowNumber, date),
      amountCents,
      note
    });

    it("finds them once a month whatever the day, each under its own label", () => {
      // October was not dated: everything fell on the 1st.
      const dates = ["2026-08-05", "2026-09-22", "2026-10-01", "2026-11-20", "2026-12-22"];
      const rows = ["Virement A", "Virement B"].flatMap((note, i) =>
        dates.map((date, j) => charge(10 * i + j, date, 5000, note))
      );
      expect(detectRecurringGroups(rows)).toMatchObject([
        // Due on its usual day, not on the first one.
        {
          note: "Virement A",
          frequency: "monthly",
          rowNumbers: [0, 1, 2, 3, 4],
          startDate: "2026-08-20"
        },
        { note: "Virement B", frequency: "monthly", rowNumbers: [10, 11, 12, 13, 14] }
      ]);
      expect(detectRecurringGroups(rows, true)).toEqual([]);
    });

    it("follows an amount that moves a little, not everyday spending", () => {
      const series = (...amounts: number[]) =>
        amounts.map((cents, i) =>
          charge(i, `2026-${String(9 + i).padStart(2, "0")}-05`, cents, "X")
        );
      expect(detectRecurringGroups(series(5913, 5913, 5913, 5943))).toMatchObject([
        { amountCents: 5913, rowNumbers: [0, 1, 2, 3] }
      ]);
      expect(detectRecurringGroups(series(3000, 2500, 3400, 2900))).toEqual([]);
      const twice = [...series(5000, 5100, 5200, 5300), charge(9, "2026-11-20", 5000, "X")];
      expect(detectRecurringGroups(twice)).toEqual([]);
    });

    it("keeps several fixed amounts of one label apart, but not an amount that was replaced", () => {
      const months = ["2026-09-01", "2026-10-03", "2026-11-01", "2026-12-04"];
      const both = months.flatMap((date, i) => [
        charge(2 * i, date, 70000, "Compte joint"),
        charge(2 * i + 1, date, 10000, "Compte joint")
      ]);
      expect(detectRecurringGroups(both).map((g) => g.amountCents)).toEqual([70000, 10000]);
      const replaced = [
        charge(1, "2026-08-24", 1000, "Box"),
        charge(2, "2026-09-26", 1000, "Box"),
        charge(3, "2026-10-25", 1000, "Box"),
        charge(4, "2026-11-20", 4000, "Box")
      ];
      expect(detectRecurringGroups(replaced)).toEqual([]);
    });
  });

  it("allows for weekends, except on rows that only share a category", () => {
    const debits = (...dates: string[]) =>
      dates.map((date, i) => ({ ...row(i + 1, date), note: `PRLV NETFLIX ${i}` }));
    // September 13 and December 13, 2026 are Sundays.
    const netflix = debits("2026-09-14", "2026-10-13", "2026-11-13", "2026-12-14");
    expect(detectRecurringGroups(netflix, true)).toMatchObject([
      { frequency: "monthly", note: "PRLV NETFLIX", rowNumbers: [1, 2, 3, 4] }
    ]);
    expect(detectRecurringGroups(netflix)).toMatchObject([{ rowNumbers: [1, 2, 3, 4] }]);
    expect(detectRecurringGroups(netflix.map((r) => ({ ...r, note: undefined })))).toEqual([]);

    const monthEnds = debits("2026-08-31", "2026-10-01", "2026-10-30", "2026-11-30");
    expect(detectRecurringGroups(monthEnds, true)).toHaveLength(1);
    const cinema = debits("2026-12-01", "2026-12-05", "2026-12-10", "2026-12-16");
    expect(detectRecurringGroups(cinema, true)).toEqual([]);
  });
});
