import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: create a goal and contribute toward it", () => {
  beforeEach(resetDb);

  it("starts a new goal at 0 saved and 0% progress", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    expect(res.body.savedAmountCents).toBe(0);
    expect(res.body.progressPercent).toBe(0);
    expect(res.body.achieved).toBe(false);
  });

  it("increases saved amount and progress on a contribution, and decreases the foyer's current balance by the same amount", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-05" })
      .expect(201);

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    const beforeDashboard = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(beforeDashboard.body.currentBalanceCents).toBe(200000);

    const contributed = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 40000, date: "2026-12-20", version: 1 })
      .expect(201);

    expect(contributed.body.savedAmountCents).toBe(40000);
    expect(contributed.body.progressPercent).toBe(40);
    expect(contributed.body.achieved).toBe(false);
    expect(contributed.body.version).toBe(2);

    const afterDashboard = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(afterDashboard.body.currentBalanceCents).toBe(160000);
    expect(afterDashboard.body.recordedIncomeCents).toBe(200000);
  });

  it("marks a goal achieved once a contribution reaches its target", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    const res = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 100000, date: "2026-12-20", version: 1 })
      .expect(201);

    expect(res.body.savedAmountCents).toBe(100000);
    expect(res.body.progressPercent).toBe(100);
    expect(res.body.achieved).toBe(true);
  });

  it("still records a manual contribution with origin \"manual\", unaffected by auto-linking (FR-012)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 20000, date: "2026-12-20", version: 1 })
      .expect(201);

    const entries = await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .expect(200);
    expect(entries.body).toHaveLength(1);
    expect(entries.body[0].origin).toBe("manual");
  });
});
