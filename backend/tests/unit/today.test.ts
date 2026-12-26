import { afterEach, expect, it, vi } from "vitest";
import { today } from "../../src/lib/today.js";

afterEach(() => vi.unstubAllEnvs());

it("is the household's calendar day, not the UTC one", () => {
  vi.setSystemTime("2026-12-31T23:30:00Z");
  vi.stubEnv("TZ", "Europe/Paris");
  expect(today()).toEqual(new Date("2027-01-01"));
  vi.stubEnv("TZ", "UTC");
  expect(today()).toEqual(new Date("2026-12-31"));
});
