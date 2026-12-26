import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

async function setup() {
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
  return { agent, foyer, goalId: goal.body.id as string };
}

describe("User Story 1: a manual Épargne expense auto-links to the default goal", () => {
  beforeEach(resetDb);

  it("creates a matching contribution with no second manual entry (FR-003)", async () => {
    const { agent, foyer, goalId } = await setup();

    const tx = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-23" })
      .expect(201);
    expect(tx.body.linkedGoalEntryId).not.toBeNull();

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goalId).savedAmountCents).toBe(10000);
  });

  it("syncs the linked entry when the transaction's amount or date changes (FR-008)", async () => {
    const { agent, foyer, goalId } = await setup();
    const tx = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-23" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${tx.body.id}`)
      .send({ amountCents: 15000, version: 1 })
      .expect(200);

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goalId).savedAmountCents).toBe(15000);
  });

  it("unlinks when the category leaves Épargne and relinks when it returns (FR-009)", async () => {
    const { agent, foyer, goalId } = await setup();
    const tx = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-23" })
      .expect(201);

    const recategorized = await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${tx.body.id}`)
      .send({ category: "autre", version: 1 })
      .expect(200);
    expect(recategorized.body.linkedGoalEntryId).toBeNull();

    let goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goalId).savedAmountCents).toBe(0);

    const relinked = await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${tx.body.id}`)
      .send({ category: "epargne", version: 2 })
      .expect(200);
    expect(relinked.body.linkedGoalEntryId).not.toBeNull();

    goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    expect(goals.body.find((g: { id: string }) => g.id === goalId).savedAmountCents).toBe(10000);
  });

  it("removes the linked entry when the source expense is deleted (FR-010)", async () => {
    const { agent, foyer, goalId } = await setup();
    const tx = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-23" })
      .expect(201);

    await agent.delete(`/api/foyers/${foyer.id}/transactions/${tx.body.id}?version=1`).expect(204);

    const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    const goal = goals.body.find((g: { id: string }) => g.id === goalId);
    expect(goal.savedAmountCents).toBe(0);
    // version: 1 (create) -> 2 (set default) -> 3 (link on create) -> 4 (unlink on delete)
    expect(goal.version).toBe(4);
  });
});
