import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: stale version is a conflict (FR-012)", () => {
  beforeEach(resetDb);

  it("rejects an edit using a stale version instead of applying it", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ amountCents: 1500, version: 1 })
      .expect(200);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ amountCents: 9999, version: 1 })
      .expect(409);

    const current = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(current.body[0].amountCents).toBe(1500);
  });

  it("rejects a delete using a stale version instead of applying it", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 100000, date: "2026-12-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ note: "corrected", version: 1 })
      .expect(200);

    await agent
      .delete(`/api/foyers/${foyer.id}/transactions/${created.body.id}?version=1`)
      .expect(409);
  });
});
