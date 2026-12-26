import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: record a transaction", () => {
  beforeEach(resetDb);

  it("lets a member record an expense, attributed to them and their foyer, appearing unverified", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1500, date: "2026-12-10" })
      .expect(201);

    expect(res.body.foyerId).toBe(foyer.id);
    expect(res.body.recordedByUserId).toBe(user.id);
    expect(res.body.verified).toBe(false);

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toEqual([expect.objectContaining({ id: res.body.id })]);
  });

  it("lets a member record an income, attributed to them and their foyer, appearing unverified", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 250000, date: "2026-12-01" })
      .expect(201);

    expect(res.body.foyerId).toBe(foyer.id);
    expect(res.body.recordedByUserId).toBe(user.id);
    expect(res.body.verified).toBe(false);
  });
});
