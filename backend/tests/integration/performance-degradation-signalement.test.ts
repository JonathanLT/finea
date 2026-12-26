import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Integration: performance degradation (US4, FR-006)", () => {
  beforeEach(resetDb);

  it("records a performance signalement once a route runs far above its own baseline", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");

    for (let i = 0; i < 3; i++) {
      await agent.get("/api/foyers").expect(200);
    }

    const findManySpy = vi
      .spyOn(prisma.foyerMembership, "findMany")
      .mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(() => resolve([]), 1200)) as never
      );

    await agent.get("/api/foyers").expect(200);

    // Recorded once the answer is sent, so that nobody waits for it.
    const rows = await vi.waitFor(async () => {
      const found = await prisma.signalement.findMany();
      expect(found).toHaveLength(1);
      return found;
    });
    expect(rows[0].severity).toBe("performance");
    expect(rows[0].operation).toBe("GET /api/foyers");

    findManySpy.mockRestore();
    consoleSpy.mockRestore();
  }, 10000);
});
