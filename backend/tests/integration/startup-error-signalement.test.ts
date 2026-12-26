import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { registerProcessErrorHandlers } from "../../src/modules/observability/process-error-handlers.js";
import { resetDb } from "../helpers.js";

registerProcessErrorHandlers();

async function waitForSignalement(deadlineMs = 2000) {
  const start = Date.now();
  while (Date.now() - start < deadlineMs) {
    const rows = await prisma.signalement.findMany();
    if (rows.length > 0) return rows;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return prisma.signalement.findMany();
}

describe("Integration: foyer-independent error (Edge Case, FR-009)", () => {
  beforeEach(resetDb);

  it("records a signalement with foyerId null for an uncaughtException outside any request", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    process.emit("uncaughtException", new Error("startup boom"));
    const rows = await waitForSignalement();
    expect(rows).toHaveLength(1);
    expect(rows[0].severity).toBe("erreur");
    expect(rows[0].foyerId).toBeNull();

    consoleSpy.mockRestore();
  });
});
