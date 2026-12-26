import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("PATCH /api/foyers/:foyerId/transactions/:transactionId/verified", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .patch("/api/foyers/x/transactions/y/verified")
      .send({ verified: true, version: 1 })
      .expect(401);
  });

  it("marks a transaction verified and increments its version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const res = await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}/verified`)
      .send({ verified: true, version: 1 })
      .expect(200);

    expect(res.body.verified).toBe(true);
    expect(res.body.version).toBe(2);
  });

  it("leaves out of the list what is already checked", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const url = `/api/foyers/${foyer.id}/transactions`;
    const base = { type: "expense", category: "autre", date: "2026-12-01" };
    const { body: checked } = await agent.post(url).send({ ...base, amountCents: 1000 });
    const { body: left } = await agent.post(url).send({ ...base, amountCents: 2500 });
    await agent.patch(`${url}/${checked.id}/verified`).send({ verified: true, version: 1 });

    const { body: list } = await agent.get(`${url}?verified=false`).expect(200);
    expect(list.map((tx: { id: string }) => tx.id)).toEqual([left.id]);
    const { body: totals } = await agent.get(`${url}/count?verified=false`).expect(200);
    expect(totals).toEqual({ count: 1, incomeCents: 0, expenseCents: 2500 });
    expect((await agent.get(`${url}?verified=true`).expect(200)).body).toHaveLength(1);
  });
});
