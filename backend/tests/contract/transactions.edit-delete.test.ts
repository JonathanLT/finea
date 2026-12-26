import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("PATCH/DELETE /api/foyers/:foyerId/transactions/:transactionId", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .patch("/api/foyers/x/transactions/y")
      .send({ version: 1 })
      .expect(401);
    await request(app).delete("/api/foyers/x/transactions/y?version=1").expect(401);
  });

  it("edits a transaction and increments its version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const edited = await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ amountCents: 1500, version: 1 })
      .expect(200);

    expect(edited.body.amountCents).toBe(1500);
    expect(edited.body.version).toBe(2);
  });

  it("deletes a transaction", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 100000, date: "2026-12-01" })
      .expect(201);

    await agent
      .delete(`/api/foyers/${foyer.id}/transactions/${created.body.id}?version=1`)
      .expect(204);

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(0);
  });
});
