import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: define a recurring rule (FR-004)", () => {
  beforeEach(resetDb);

  it("immediately generates a real transaction for every elapsed occurrence since a past start date", async () => {
    const agent = request.agent(app);
    const user = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const rule = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(transactions.body).toHaveLength(4);
    const dates = transactions.body.map((t: { date: string }) => t.date).sort();
    expect(dates).toEqual(["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]);
    for (const t of transactions.body) {
      expect(t).toMatchObject({
        foyerId: foyer.id,
        recordedByUserId: user.id,
        recurringRuleId: rule.body.id,
        amountCents: 85000,
        verified: false
      });
    }
  });

  it("clamps an end-of-month occurrence to the last valid day of a shorter month (FR-012)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "autre", amountCents: 1000, frequency: "monthly", startDate: "2026-01-31" })
      .expect(201);

    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions?category=autre`).expect(200);
    const dates = transactions.body.map((t: { date: string }) => t.date);
    expect(dates).toContain("2026-02-28");
  });
});
