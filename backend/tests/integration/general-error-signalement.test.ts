import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Integration: general application error (US2, FR-002/FR-003/FR-009/SC-006)", () => {
  beforeEach(resetDb);

  it("records a signalement with severity erreur and groups a repeated occurrence into the same row", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");

    const findManySpy = vi.spyOn(prisma.foyerMembership, "findMany").mockRejectedValue(new Error("boom"));

    await agent.get("/api/foyers").expect(500);

    const afterFirst = await prisma.signalement.findMany();
    expect(afterFirst).toHaveLength(1);
    expect(afterFirst[0].severity).toBe("erreur");
    expect(afterFirst[0].occurrenceCount).toBe(1);

    await agent.get("/api/foyers").expect(500);

    const afterSecond = await prisma.signalement.findMany();
    expect(afterSecond).toHaveLength(1);
    expect(afterSecond[0].id).toBe(afterFirst[0].id);
    expect(afterSecond[0].occurrenceCount).toBe(2);

    findManySpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
