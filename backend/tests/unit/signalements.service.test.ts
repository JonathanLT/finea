import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  captureSignalement,
  notifySignalement
} from "../../src/modules/observability/signalements.service.js";
import { resetDb } from "../helpers.js";

describe("captureSignalement (FR-003/SC-006)", () => {
  beforeEach(resetDb);

  it("groups a repeated fingerprint into one row and increments occurrenceCount", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "boom 1",
      errorType: "TypeError"
    });
    await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "boom 2",
      errorType: "TypeError"
    });

    const rows = await prisma.signalement.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].occurrenceCount).toBe(2);
    expect(rows[0].detail).toBe("boom 2");

    consoleSpy.mockRestore();
  });

  it("leaves firstSeenAt unchanged across repeated occurrences", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const first = await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "a",
      errorType: "TypeError"
    });
    const second = await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "b",
      errorType: "TypeError"
    });

    expect(second.firstSeenAt).toEqual(first.firstSeenAt);
    expect(second.lastSeenAt.getTime()).toBeGreaterThanOrEqual(first.lastSeenAt.getTime());
  });

  it("creates a separate row for a different fingerprint and calls notifySignalement only for each new fingerprint", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "a",
      errorType: "TypeError"
    });
    await captureSignalement({
      severity: "erreur",
      operation: "GET /x",
      detail: "a-again",
      errorType: "TypeError"
    });
    await captureSignalement({
      severity: "financier",
      operation: "dashboard.computeMonthlyOverview",
      detail: "b"
    });

    const rows = await prisma.signalement.findMany();
    expect(rows).toHaveLength(2);

    const notifyCalls = consoleSpy.mock.calls.filter((call) =>
      String(call[0]).startsWith("[SIGNALEMENT]")
    );
    expect(notifyCalls).toHaveLength(2);

    consoleSpy.mockRestore();
  });

  it("notifySignalement logs a single tagged line with severity and operation", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    notifySignalement({
      id: "s1",
      severity: "performance",
      fingerprint: "performance:GET /slow",
      operation: "GET /slow",
      detail: "d",
      foyerId: null,
      recordReference: null,
      occurrenceCount: 1,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      notifiedAt: null
    });

    expect(consoleSpy).toHaveBeenCalledTimes(1);
    const logged = String(consoleSpy.mock.calls[0][0]);
    expect(logged).toContain("[SIGNALEMENT]");
    expect(logged).toContain('"severity":"performance"');
    expect(logged).toContain('"operation":"GET /slow"');

    consoleSpy.mockRestore();
  });
});
