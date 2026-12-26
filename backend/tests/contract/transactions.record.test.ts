import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("POST /api/foyers/:foyerId/transactions", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .post("/api/foyers/00000000-0000-0000-0000-000000000000/transactions")
      .send({ type: "expense", category: "alimentation", amountCents: 1000, date: "2026-12-01" })
      .expect(401);
  });

  it("requires foyer membership", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "outsider@example.com");
    const other = request.agent(app);
    await signInWithGoogle(other, "owner@example.com");
    const foyer = await createFoyerAs(other, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 1000, date: "2026-12-01" })
      .expect(403);
  });

  it("records a transaction and returns it unverified at version 1", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 4250, date: "2026-12-01", note: "Courses" })
      .expect(201);

    expect(res.body).toMatchObject({
      foyerId: foyer.id,
      recordedByUserId: user.id,
      type: "expense",
      category: "alimentation",
      amountCents: 4250,
      note: "Courses",
      verified: false,
      version: 1
    });
  });

  it("records savings under their own category", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "epargne", amountCents: 5000, date: "2026-12-05" })
      .expect(201);

    expect(res.body.category).toBe("epargne");
  });
});
