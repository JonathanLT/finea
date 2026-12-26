import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: stale version is a conflict (FR-013)", () => {
  beforeEach(resetDb);

  it("rejects an edit using a stale version instead of applying it", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "autre", amountCents: 1000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ amountCents: 1500, version: 1 })
      .expect(200);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ amountCents: 9999, version: 1 })
      .expect(409);

    const current = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(current.body[0].amountCents).toBe(1500);
  });
});
