import { describe, expect, it } from "vitest";
import { detectRecurringGroups } from "../../src/modules/imports/recurring-detection.js";
import type { ParsedRow } from "../../src/modules/imports/csv-parser.js";

function row(rowNumber: number, date: string): ParsedRow {
  return { rowNumber, type: "expense", category: "logement", amountCents: 80000, date: new Date(date) };
}

describe("detectRecurringGroups (FR-011)", () => {
  it("qualifies a monthly group even across month-end clamping (Jan 31 -> Feb 28 -> Mar 28 -> Apr 28)", () => {
    const rows = [row(1, "2026-01-31"), row(2, "2026-02-28"), row(3, "2026-03-28"), row(4, "2026-04-28")];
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
    const rows = [row(1, "2026-01-31"), row(2, "2026-02-28"), row(3, "2026-03-31"), row(4, "2026-04-30")];
    expect(detectRecurringGroups(rows)).toEqual([
      expect.objectContaining({ frequency: "monthly", rowNumbers: [1, 2, 3, 4], lastDate: "2026-04-30" })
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

  it("allows for weekends in a statement only", () => {
    const debits = (...dates: string[]) =>
      dates.map((date, i) => ({ ...row(i + 1, date), note: `PRLV NETFLIX ${i}` }));
    // September 13 and December 13, 2026 are Sundays.
    const netflix = debits("2026-09-14", "2026-10-13", "2026-11-13", "2026-12-14");
    expect(detectRecurringGroups(netflix, true)).toMatchObject([
      { frequency: "monthly", note: "PRLV NETFLIX", rowNumbers: [1, 2, 3, 4] }
    ]);
    expect(detectRecurringGroups(netflix)).toEqual([]);

    const monthEnds = debits("2026-08-31", "2026-10-01", "2026-10-30", "2026-11-30");
    expect(detectRecurringGroups(monthEnds, true)).toHaveLength(1);
    const cinema = debits("2026-12-01", "2026-12-05", "2026-12-10", "2026-12-16");
    expect(detectRecurringGroups(cinema, true)).toEqual([]);
  });
});
