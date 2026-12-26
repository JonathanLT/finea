import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: a goal can't be deleted while it is the default (FR-013)", () => {
  beforeEach(resetDb);

  it("rejects deletion while the goal is the default, then allows it once cleared", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);

    await agent
      .delete(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}?version=2`)
      .expect(400);

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: false, version: 2 })
      .expect(200);

    await agent
      .delete(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}?version=3`)
      .expect(204);
  });

  it("lets a non-default goal be deleted as before", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 });

    await agent
      .delete(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}?version=1`)
      .expect(204);
  });
});
