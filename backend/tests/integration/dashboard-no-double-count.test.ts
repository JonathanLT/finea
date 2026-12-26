import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("An auto-linked Épargne contribution moves the Dashboard balance exactly once (research.md #7)", () => {
  beforeEach(resetDb);

  it("does not subtract an auto-linked contribution a second time via netGoalHoldingsCents", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);

    const before = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(before.body.currentBalanceCents).toBe(200000);

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 30000, date: "2026-12-10" })
      .expect(201);

    const after = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    // The 30000 left the balance once, as an ordinary expense — not a second time through
    // the goal's auto-linked contribution.
    expect(after.body.currentBalanceCents).toBe(170000);
    expect(after.body.recordedExpenseCents).toBe(30000);
  });

  it("still subtracts a manual contribution exactly once, as before this feature (FR-012)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 30000, date: "2026-12-10", version: 1 })
      .expect(201);

    const after = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(after.body.currentBalanceCents).toBe(170000);
    expect(after.body.recordedExpenseCents).toBe(0);
  });
});
