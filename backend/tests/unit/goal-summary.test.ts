import { describe, expect, it } from "vitest";
import { computeGoalSummary } from "../../src/modules/savings-goals/savings-goals.service.js";

const today = new Date(Date.UTC(2026, 11, 23));

describe("computeGoalSummary", () => {
  it("rounds progressPercent to the nearest whole percent", () => {
    const { savedAmountCents, progressPercent } = computeGoalSummary(
      30000,
      null,
      [{ type: "contribution", amountCents: 10000 }],
      today
    );
    expect(savedAmountCents).toBe(10000);
    expect(progressPercent).toBe(33);
  });

  it("marks achieved once saved reaches the target, uncapped above 100%", () => {
    const { achieved, progressPercent } = computeGoalSummary(
      10000,
      null,
      [{ type: "contribution", amountCents: 15000 }],
      today
    );
    expect(achieved).toBe(true);
    expect(progressPercent).toBe(150);
  });

  it("nets contributions and withdrawals", () => {
    const { savedAmountCents } = computeGoalSummary(
      10000,
      null,
      [
        { type: "contribution", amountCents: 8000 },
        { type: "withdrawal", amountCents: 3000 }
      ],
      today
    );
    expect(savedAmountCents).toBe(5000);
  });

  it("is overdue once its target date has passed without being achieved", () => {
    const pastDate = new Date(Date.UTC(2026, 11, 1));
    const { overdue } = computeGoalSummary(10000, pastDate, [{ type: "contribution", amountCents: 1000 }], today);
    expect(overdue).toBe(true);
  });

  it("is not overdue once achieved, even past its target date", () => {
    const pastDate = new Date(Date.UTC(2026, 11, 1));
    const { overdue, achieved } = computeGoalSummary(10000, pastDate, [{ type: "contribution", amountCents: 10000 }], today);
    expect(achieved).toBe(true);
    expect(overdue).toBe(false);
  });

  it("is not overdue with no target date", () => {
    const { overdue } = computeGoalSummary(10000, null, [], today);
    expect(overdue).toBe(false);
  });
});
