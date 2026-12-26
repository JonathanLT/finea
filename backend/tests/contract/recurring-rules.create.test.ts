import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("POST /api/foyers/:foyerId/recurring-rules", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app)
      .post("/api/foyers/00000000-0000-0000-0000-000000000000/recurring-rules")
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-23" })
      .expect(401);
  });

  it("requires foyer membership", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "outsider@example.com");
    const other = request.agent(app);
    await signInWithGoogle(other, "owner@example.com");
    const foyer = await createFoyerAs(other, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-23" })
      .expect(403);
  });

  it("creates a rule and returns it active at version 1", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-23" })
      .expect(201);

    expect(res.body).toMatchObject({
      foyerId: foyer.id,
      createdByUserId: user.id,
      type: "expense",
      category: "logement",
      amountCents: 85000,
      frequency: "monthly",
      active: true,
      version: 1
    });
  });
});
