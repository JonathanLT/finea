import { describe, expect, it } from "vitest";
import { isDegraded, recordDuration } from "../../src/modules/observability/performance-baseline.js";

describe("performance-baseline (US4, FR-006)", () => {
  it("is never degraded before a baseline exists", () => {
    expect(isDegraded("GET /fresh-route", 5000)).toBe(false);
  });

  it("flags a duration as degraded only above 3x the route's rolling median AND 1000ms", () => {
    const route = "GET /slow-candidate";
    for (let i = 0; i < 10; i++) recordDuration(route, 100);

    expect(isDegraded(route, 250)).toBe(false);
    expect(isDegraded(route, 1500)).toBe(true);
  });

  it("does not flag a merely-doubled but still-fast route (absolute floor)", () => {
    const route = "GET /fast-route";
    for (let i = 0; i < 10; i++) recordDuration(route, 5);

    expect(isDegraded(route, 15)).toBe(false);
  });

  it("keeps only the last 50 durations per route, letting the baseline adapt", () => {
    const route = "GET /adapting-route";
    for (let i = 0; i < 50; i++) recordDuration(route, 100);
    for (let i = 0; i < 50; i++) recordDuration(route, 2000);

    expect(isDegraded(route, 2100)).toBe(false);
  });
});
