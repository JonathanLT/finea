import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: designating a default goal backfills unlinked Épargne expenses (FR-007)", () => {
  beforeEach(resetDb);

  it("links every Épargne expense recorded before a default goal existed, exactly once", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const tx1 = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-01" })
      .expect(201);
    expect(tx1.body.linkedGoalEntryId).toBeNull();

    const tx2 = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 5000, date: "2026-12-10" })
      .expect(201);
    expect(tx2.body.linkedGoalEntryId).toBeNull();

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });

    const setDefault = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);
    expect(setDefault.body.savedAmountCents).toBe(15000);

    const entries = await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .expect(200);
    expect(entries.body).toHaveLength(2);
    expect(entries.body.every((e: { origin: string }) => e.origin === "automatic")).toBe(true);
  });

  it("does not duplicate links on a repeated designation", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-01" })
      .expect(201);

    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });

    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: false, version: 2 })
      .expect(200);
    const reDefaulted = await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 3 })
      .expect(200);

    expect(reDefaulted.body.savedAmountCents).toBe(10000);
    const entries = await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .expect(200);
    expect(entries.body).toHaveLength(1);
  });
});
