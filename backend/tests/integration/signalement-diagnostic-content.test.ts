import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Integration: diagnostic content sufficiency (US3, FR-004/SC-004)", () => {
  beforeEach(resetDb);

  it("carries the operation, record reference, technical detail, and timestamp needed to diagnose the cause", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const transaction = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "logement", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const findUniqueSpy = vi.spyOn(prisma.transaction, "findUnique").mockRejectedValueOnce(new Error("disk full"));

    const before = new Date();
    await agent.delete(`/api/foyers/${foyer.id}/transactions/${transaction.body.id}?version=1`).expect(500);

    const rows = await prisma.signalement.findMany();
    expect(rows).toHaveLength(1);
    const row = rows[0];

    expect(row.operation).toBe("DELETE /api/foyers/:id/transactions/:id");
    expect(row.recordReference).toBe(`recordId=${transaction.body.id}`);
    expect(row.detail).toContain("disk full");
    expect(row.firstSeenAt.getTime()).toBeGreaterThanOrEqual(before.getTime());

    findUniqueSpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
