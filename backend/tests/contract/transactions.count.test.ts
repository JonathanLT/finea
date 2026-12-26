import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET /api/foyers/:foyerId/transactions/count", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .get("/api/foyers/00000000-0000-0000-0000-000000000000/transactions/count")
      .expect(401);
  });

  it("rejects a non-member of the foyer", async () => {
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");

    await outsider.get(`/api/foyers/${foyer.id}/transactions/count`).expect(403);
  });

  it("returns the count and totals of the foyer with no filters", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-05" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const res = await agent.get(`/api/foyers/${foyer.id}/transactions/count`).expect(200);
    expect(res.body).toEqual({ count: 2, incomeCents: 200000, expenseCents: 1000 });
  });

  it("returns the count and totals scoped by type", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-05" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const res = await agent.get(`/api/foyers/${foyer.id}/transactions/count?type=income`).expect(200);
    expect(res.body).toEqual({ count: 1, incomeCents: 200000, expenseCents: 0 });
  });
});
