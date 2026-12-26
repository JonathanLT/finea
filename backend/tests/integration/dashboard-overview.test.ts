import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: this month's financial overview", () => {
  beforeEach(resetDb);

  it("computes the current balance, this month's recorded totals, and a projected end-of-month balance", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-05" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 50000, date: "2026-12-10" })
      .expect(201);

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 30000, frequency: "monthly", startDate: "2026-12-28" })
      .expect(201);

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(res.body.currentBalanceCents).toBe(150000);
    expect(res.body.recordedIncomeCents).toBe(200000);
    expect(res.body.recordedExpenseCents).toBe(50000);
    expect(res.body.endOfMonthBalanceIsProjected).toBe(true);
    expect(res.body.endOfMonthBalanceCents).toBe(150000 - 30000);
    expect(res.body.upcomingOccurrences).toHaveLength(1);
    expect(res.body.upcomingOccurrences[0]).toMatchObject({
      date: "2026-12-28",
      type: "expense",
      category: "logement",
      amountCents: 30000
    });
  });

  it("counts a transaction already recorded for later this month in the projection, not in the current balance", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const record = (body: object) => agent.post(`/api/foyers/${foyer.id}/transactions`).send(body).expect(201);
    await record({ type: "income", category: "salaire", amountCents: 100000, date: "2026-12-05" });
    await record({ type: "expense", category: "loisirs", amountCents: 30000, date: "2026-12-30" });
    await record({ type: "expense", category: "loisirs", amountCents: 7000, date: "2027-01-10" });

    const december = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(december.body).toMatchObject({
      currentBalanceCents: 100000,
      recordedExpenseCents: 30000,
      endOfMonthBalanceCents: 70000,
      endOfMonthBalanceIsProjected: true
    });

    const january = await agent.get(`/api/foyers/${foyer.id}/dashboard?month=2027-01`).expect(200);
    expect(january.body.endOfMonthBalanceCents).toBe(63000);
  });

  it("shows zero and an empty state for a foyer with no transactions or rules", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(res.body).toMatchObject({
      currentBalanceCents: 0,
      recordedIncomeCents: 0,
      recordedExpenseCents: 0,
      endOfMonthBalanceCents: 0,
      upcomingOccurrences: []
    });
  });
});
