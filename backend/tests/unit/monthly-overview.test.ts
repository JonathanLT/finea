import { describe, expect, it } from "vitest";
import { resolveMonth } from "../../src/modules/dashboard/dashboard.service.js";

describe("resolveMonth", () => {
  it("defaults to the current month when none is given", () => {
    const today = new Date(Date.UTC(2026, 11, 23));
    const { month, monthStart, monthEnd } = resolveMonth(undefined, today);
    expect(month).toBe("2026-12");
    expect(monthStart.toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(monthEnd.toISOString().slice(0, 10)).toBe("2026-12-31");
  });

  it("resolves an explicit month, including a non-leap February's 28 days", () => {
    const today = new Date(Date.UTC(2026, 11, 23));
    const { month, monthStart, monthEnd } = resolveMonth("2027-02", today);
    expect(month).toBe("2027-02");
    expect(monthStart.toISOString().slice(0, 10)).toBe("2027-02-01");
    expect(monthEnd.toISOString().slice(0, 10)).toBe("2027-02-28");
  });
});
