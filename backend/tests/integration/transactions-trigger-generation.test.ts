import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: viewing transactions also triggers catch-up generation (FR-004)", () => {
  beforeEach(resetDb);

  it("generates due occurrences for the foyer's active rules when listing transactions", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    // Inserted directly via Prisma, bypassing the create endpoint's own
    // immediate generation, so only the transactions-list handler's catch-up
    // call (not creation-time generation) can be responsible for the result.
    await prisma.recurringRule.create({
      data: {
        foyerId: foyer.id,
        createdByUserId: user.id,
        type: "expense",
        category: "logement",
        amountCents: 50000,
        frequency: "monthly",
        startDate: new Date("2026-11-01")
      }
    });

    const res = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(res.body).toHaveLength(2);
  });
});
