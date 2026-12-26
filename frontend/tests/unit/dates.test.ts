import { afterEach, expect, it, vi } from "vitest";
import { formatDate, formatDayRange, monthBefore } from "../../src/lib/dates.js";

afterEach(() => vi.useRealTimers());

it.each([
  // The current month: up to the same day, or to the end of a shorter month.
  ["2026-12-25", "2026-12", "2026-11-01", "2026-11-25"],
  ["2026-12-31", "2026-12", "2026-11-01", "2026-11-30"],
  ["2027-03-30", "2027-03", "2027-02-01", "2027-02-28"],
  // A month that is over: the whole one before.
  ["2026-12-25", "2026-01", "2025-12-01", "2025-12-31"]
])("on %s, compares %s with %s to %s", (today, month, start, end) => {
  vi.useFakeTimers({ now: new Date(`${today}T12:00:00`) });
  expect(monthBefore(month)).toEqual({ start, end });
});

it('says "the first" of the month as French does', () => {
  expect(formatDate("2026-12-01")).toBe("1er décembre 2026");
  expect(formatDate("2026-12-11")).toBe("11 décembre 2026");
  expect(formatDayRange("2026-11-01", "2026-11-25")).toMatch(/^1er.25 nov\.$/);
});
