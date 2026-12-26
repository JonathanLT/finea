import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Open-ended savings goals (no target amount)", () => {
  beforeEach(resetDb);

  it("creates a goal with no targetAmountCents: no percentage, never achieved, never overdue", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Épargne libre", targetDate: "2020-01-01" })
      .expect(201);

    expect(res.body).toMatchObject({
      targetAmountCents: null,
      savedAmountCents: 0,
      progressPercent: null,
      achieved: false,
      overdue: false
    });

    const contributed = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${res.body.id}/entries`)
      .send({ type: "contribution", amountCents: 50000, date: "2026-12-20", version: 1 })
      .expect(201);

    expect(contributed.body).toMatchObject({
      savedAmountCents: 50000,
      progressPercent: null,
      achieved: false,
      overdue: false
    });
  });

  it("edits an existing goal to drop its targetAmountCents", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);

    const edited = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}`)
      .send({ targetAmountCents: null, version: 1 })
      .expect(200);

    expect(edited.body).toMatchObject({ targetAmountCents: null, progressPercent: null });
  });
});
