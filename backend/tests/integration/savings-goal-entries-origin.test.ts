import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: distinguishing automatic from manual contributions (FR-011)", () => {
  beforeEach(resetDb);

  it("tags an auto-linked and a manually recorded entry on the same goal with the right origin", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const goal = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 1000000 });
    await agent
      .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
      .send({ isDefault: true, version: 1 })
      .expect(200);

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 10000, date: "2026-12-10" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .send({ type: "contribution", amountCents: 5000, date: "2026-12-15", version: 3 })
      .expect(201);

    const entries = await agent
      .get(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
      .expect(200);

    expect(entries.body).toHaveLength(2);
    const byOrigin = Object.fromEntries(
      entries.body.map((e: { origin: string; amountCents: number }) => [e.origin, e.amountCents])
    );
    expect(byOrigin.automatic).toBe(10000);
    expect(byOrigin.manual).toBe(5000);
  });
});
