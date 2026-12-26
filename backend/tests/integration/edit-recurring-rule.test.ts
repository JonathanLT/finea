import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: editing a recurring rule never alters its past transactions (SC-004)", () => {
  beforeEach(resetDb);

  it("applies an amount change only to future occurrences, leaving already-generated transactions unchanged", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    const before = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(before.body).toHaveLength(4);
    const beforeAmounts = before.body.map((t: { amountCents: number }) => t.amountCents);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ amountCents: 90000, version: created.body.version })
      .expect(200);

    const after = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(after.body).toHaveLength(4);
    expect(after.body.map((t: { amountCents: number }) => t.amountCents)).toEqual(beforeAmounts);
  });
});
