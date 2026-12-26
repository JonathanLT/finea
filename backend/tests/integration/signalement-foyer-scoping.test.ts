import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Integration: foyer-scoped signalement without cross-foyer leakage (US3, FR-005)", () => {
  beforeEach(resetDb);

  it("identifies the triggering foyer by reference and carries no other foyer's data", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyerA = await createFoyerAs(agent, "Foyer A");
    const foyerB = await createFoyerAs(agent, "Confidentiel Foyer B");

    const groupBySpy = vi.spyOn(prisma.transaction, "groupBy").mockRejectedValueOnce(new Error("boom"));

    await agent.get(`/api/foyers/${foyerA.id}/dashboard`).expect(500);

    const rows = await prisma.signalement.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].foyerId).toBe(foyerA.id);

    const serialized = JSON.stringify(rows[0]);
    expect(serialized).not.toContain(foyerB.id);
    expect(serialized).not.toContain("Confidentiel Foyer B");

    groupBySpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
