import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: correct or wind down a goal", () => {
  beforeEach(resetDb);

  it("recalculates progress after editing the target amount", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 50000, date: "2026-12-10", version: 1 })
      .expect(201);

    const edited = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .send({ targetAmountCents: 200000, version: 2 })
      .expect(200);

    expect(edited.body.savedAmountCents).toBe(50000);
    expect(edited.body.progressPercent).toBe(25);
  });

  it("removes a target date", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000, targetDate: "2027-06-01" })
      .expect(201);

    const edited = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .send({ targetDate: null, version: 1 })
      .expect(200);
    expect(edited.body.targetDate).toBeNull();
  });

  it("rejects a withdrawal larger than the goal's current saved amount", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 20000, date: "2026-12-10", version: 1 })
      .expect(201);

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "withdrawal", amountCents: 30000, date: "2026-12-15", version: 2 })
      .expect(400);
  });

  it("applies a valid withdrawal by decreasing saved amount and increasing the foyer's balance", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 50000, date: "2026-12-10", version: 1 })
      .expect(201);

    const withdrawn = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "withdrawal", amountCents: 20000, date: "2026-12-15", version: 2 })
      .expect(201);

    expect(withdrawn.body.savedAmountCents).toBe(30000);

    const dashboard = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(dashboard.body.currentBalanceCents).toBe(-30000);
  });

  it("rejects an edit, a withdrawal, or a delete using a stale version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .send({ targetAmountCents: 150000, version: 1 })
      .expect(200);

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .send({ targetAmountCents: 999999, version: 1 })
      .expect(409);

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 1000, date: "2026-12-10", version: 1 })
      .expect(409);

    await agent
      .delete(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .query({ version: 1 })
      .expect(409);
  });

  it("deletes a goal and removes it from the list", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    await agent
      .delete(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .query({ version: 1 })
      .expect(204);

    const list = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(list.body).toHaveLength(0);
  });
});
