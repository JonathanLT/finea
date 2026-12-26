import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: a recurring Épargne rule's generated transactions auto-link too", () => {
  beforeEach(resetDb);

  it("links every transaction a recurring Épargne rule generates, just like a manual one (FR-003)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({
        type: "expense",
        category: "epargne",
        amountCents: 20000,
        frequency: "monthly",
        startDate: "2026-09-23"
      })
      .expect(201);

    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions?category=epargne`).expect(200);
    expect(transactions.body).toHaveLength(4);
    for (const t of transactions.body) {
      expect(t.linkedGoalEntryId).not.toBeNull();
    }

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goal.body.id).savedAmountCents).toBe(80000);
  });

  it("generates no duplicate link on a repeated catch-up generation call", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({
        type: "expense",
        category: "epargne",
        amountCents: 20000,
        frequency: "monthly",
        startDate: "2026-09-23"
      })
      .expect(201);

    // Listing transactions (and recurring rules) re-triggers the same catch-up generation.
    await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goal.body.id).savedAmountCents).toBe(80000);
  });
});
