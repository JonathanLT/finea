import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET /api/foyers/:foyerId/savings-goals/:goalId/entries", () => {
  beforeEach(resetDb);

  it("requires foyer membership", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "outsider@example.com");
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");
    const goal = await owner
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent.get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`).expect(403);
  });

  it("returns 404 for an unknown goal", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/00000000-0000-0000-0000-000000000000/entries`)
      .expect(404);
  });

  it("returns each entry's shape including its origin", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 5000, date: "2026-12-20", version: 1 })
      .expect(201);

    const res = await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      goalId: goal.body.id,
      type: "contribution",
      amountCents: 5000,
      date: "2026-12-20",
      recordedByUserId: user.id,
      origin: "manual"
    });
  });
});
