import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("POST /api/foyers/:foyerId/savings-goals", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .post("/api/foyers/00000000-0000-0000-0000-000000000000/savings-goals")
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(401);
  });

  it("requires foyer membership", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "outsider@example.com");
    const other = request.agent(app);
    await signInWithGoogle(other, "owner@example.com");
    const foyer = await createFoyerAs(other, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(403);
  });

  it("rejects a zero or negative targetAmountCents", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 0 })
      .expect(400);
  });

  it("creates a goal at 0 saved and returns it with its derived summary fields", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000, targetDate: "2027-06-01" })
      .expect(201);

    expect(res.body).toMatchObject({
      foyerId: foyer.id,
      createdByUserId: user.id,
      name: "Vacances",
      targetAmountCents: 100000,
      targetDate: "2027-06-01",
      savedAmountCents: 0,
      progressPercent: 0,
      achieved: false,
      overdue: false,
      version: 1
    });
  });
});

describe("POST /api/foyers/:foyerId/savings-goals/:goalId/entries", () => {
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

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 5000, date: "2026-12-20", version: 1 })
      .expect(403);
  });

  it("rejects a zero or negative amountCents", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 0, date: "2026-12-20", version: 1 })
      .expect(400);
  });
});
