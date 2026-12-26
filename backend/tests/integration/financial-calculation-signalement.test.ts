import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Integration: financial-calculation failure (US1, FR-001)", () => {
  beforeEach(resetDb);

  it("records a signalement with severity financier when a dashboard calculation produces an incoherent result", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const groupBySpy = vi.spyOn(prisma.transaction, "groupBy").mockResolvedValueOnce([
      // @ts-expect-error - forcing an incoherent result through the real HTTP path
      { type: "income", accountId: null, toAccountId: null, _sum: { amountCents: NaN } }
    ]);

    await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(500);

    const rows = await prisma.signalement.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].severity).toBe("financier");
    expect(rows[0].operation).toBe("dashboard.computeMonthlyOverview");

    groupBySpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
