import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: opening the dashboard alone triggers today's catch-up generation (FR-013)", () => {
  beforeEach(resetDb);

  it("generates an already-due occurrence into a real transaction on the very first dashboard request", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    // Inserted directly via Prisma, bypassing the create endpoint's own
    // immediate generation, so only the dashboard handler's own catch-up
    // call can be responsible for the result.
    await prisma.recurringRule.create({
      data: {
        foyerId: foyer.id,
        createdByUserId: user.id,
        type: "income",
        category: "salaire",
        amountCents: 250000,
        frequency: "monthly",
        startDate: new Date("2026-11-23")
      }
    });

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(res.body.currentBalanceCents).toBe(500000);
    expect(res.body.upcomingOccurrences).toHaveLength(0);

    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(transactions.body).toHaveLength(2);
  });
});
