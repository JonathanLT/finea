import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("PATCH /api/foyers/:foyerId/savings-goals/:goalId/default", () => {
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
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(403);
  });

  it("returns 404 for an unknown goal", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/00000000-0000-0000-0000-000000000000/default`)
      .send({ isDefault: true, version: 1 })
      .expect(404);
  });

  it("returns 409 on a stale version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 99 })
      .expect(409);
  });

  it("toggles isDefault on and off, bumping version each time", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });
    expect(goal.body.isDefault).toBe(false);

    const setRes = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);
    expect(setRes.body).toMatchObject({ isDefault: true, version: 2 });

    const clearRes = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: false, version: 2 })
      .expect(200);
    expect(clearRes.body).toMatchObject({ isDefault: false, version: 3 });
  });
});
