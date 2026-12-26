import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 5: bring savings goal history along with the transactions", () => {
  beforeEach(resetDb);

  it("links a row naming an existing savings goal to it, exactly as a manual contribution would", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances" })
      .expect(201);

    const csv = [
      "date,amountCents,type,category,note,goalName",
      "2026-11-05,10000,expense,epargne,Virement,Vacances"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);
    expect(preview.body.goalMappings).toEqual([
      { goalName: "Vacances", rowNumbers: [1], existingGoalId: goal.body.id }
    ]);

    await agent.post(`/api/foyers/${foyer.id}/imports/confirm`).send({ fileName: "a.csv", csv }).expect(201);

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    const updatedGoal = goals.body.find((g: { id: string }) => g.id === goal.body.id);
    expect(updatedGoal.savedAmountCents).toBe(10000);
  });
});
