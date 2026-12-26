import { describe, expect, it } from "vitest";
import { collectDueOccurrences, nextOccurrence } from "../../src/modules/recurring-rules/occurrence-dates.js";

const day = (iso: string) => new Date(iso);
const days = (dates: Date[]) => dates.map((d) => d.toISOString().slice(0, 10));

describe("nextOccurrence", () => {
  it("starts with startDate itself", () => {
    expect(nextOccurrence(day("2026-12-01"), "weekly", null)).toEqual(day("2026-12-01"));
  });

  it("steps weekly by 7 days", () => {
    expect(nextOccurrence(day("2026-12-01"), "weekly", day("2026-12-01"))).toEqual(day("2026-12-08"));
  });

  it("clamps a monthly occurrence to the last valid day (FR-012)", () => {
    expect(nextOccurrence(day("2026-01-31"), "monthly", day("2026-01-31"))).toEqual(day("2026-02-28"));
    expect(nextOccurrence(day("2026-01-30"), "monthly", day("2026-01-30"))).toEqual(day("2026-02-28"));
  });

  it("clamps Feb 29 to Feb 28 in a non-leap year (FR-012)", () => {
    expect(nextOccurrence(day("2028-02-29"), "yearly", day("2028-02-29"))).toEqual(day("2029-02-28"));
  });

  it("never charges a month twice when the cursor drifted off the rule's own day", () => {
    // Cursor left on the 28th by the former stepping, for a rule of the 31st.
    expect(nextOccurrence(day("2026-01-31"), "monthly", day("2026-12-28"))).toEqual(day("2027-01-31"));
  });

  it("keeps the rule's anchor after a change of frequency", () => {
    expect(nextOccurrence(day("2026-01-15"), "weekly", day("2026-03-15"))).toEqual(day("2026-03-19"));
    expect(nextOccurrence(day("2025-06-10"), "yearly", day("2026-03-10"))).toEqual(day("2026-06-10"));
  });
});

describe("collectDueOccurrences", () => {
  it("collects every occurrence from startDate up to and including today, never past it", () => {
    const due = collectDueOccurrences(day("2026-09-23"), "monthly", day("2026-12-23"), null, null);
    expect(days(due)).toEqual(["2026-09-23", "2026-10-23", "2026-11-23", "2026-12-23"]);
  });

  it("returns to the 31st after a shorter month (FR-012)", () => {
    const due = collectDueOccurrences(day("2026-01-31"), "monthly", day("2026-05-31"), null, null);
    expect(days(due)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  });

  it("returns to Feb 29 on the next leap year (FR-012)", () => {
    const due = collectDueOccurrences(day("2028-02-29"), "yearly", day("2032-12-31"), null, null);
    expect(days(due)).toEqual(["2028-02-29", "2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
  });

  it("resumes after the given cursor instead of restarting from startDate", () => {
    const due = collectDueOccurrences(day("2026-09-23"), "monthly", day("2026-12-23"), day("2026-11-23"), null);
    expect(days(due)).toEqual(["2026-12-23"]);
  });

  it("stops at endDate even when today is later", () => {
    const due = collectDueOccurrences(day("2026-09-23"), "monthly", day("2026-12-23"), null, day("2026-10-23"));
    expect(days(due)).toEqual(["2026-09-23", "2026-10-23"]);
  });
});
