import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 5: a row naming a goal that doesn't exist yet", () => {
  beforeEach(resetDb);

  it("creates an open-ended goal and its first entry", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const csv = [
      "date,amountCents,type,category,note,goalName",
      "2026-11-05,10000,expense,epargne,Virement,Nouvelle voiture"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);
    expect(preview.body.goalMappings).toEqual([
      { goalName: "Nouvelle voiture", rowNumbers: [1], existingGoalId: null }
    ]);

    await agent.post(`/api/foyers/${foyer.id}/imports/confirm`).send({ fileName: "a.csv", csv }).expect(201);

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body).toEqual([
      expect.objectContaining({ name: "Nouvelle voiture", targetAmountCents: null, savedAmountCents: 10000 })
    ]);
  });
});
