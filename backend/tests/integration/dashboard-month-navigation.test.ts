import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: browse a different month", () => {
  beforeEach(resetDb);

  it("shows a past month's real balance and a future month's cumulative projection, then returns to the current month", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    // Recorded in November (a fully elapsed past month).
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 300000, date: "2026-11-05" })
      .expect(201);

    // Recorded in December (the current month).
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 20000, date: "2026-12-10" })
      .expect(201);

    // Monthly rule whose occurrences land across December, January, and February.
    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 90000, frequency: "monthly", startDate: "2026-12-27" })
      .expect(201);

    const past = await agent.get(`/api/foyers/${foyer.id}/dashboard?month=2026-11`).expect(200);
    expect(past.body).toMatchObject({
      isPastMonth: true,
      endOfMonthBalanceIsProjected: false,
      endOfMonthBalanceCents: 300000,
      upcomingOccurrences: []
    });

    const future = await agent.get(`/api/foyers/${foyer.id}/dashboard?month=2027-02`).expect(200);
    expect(future.body.isPastMonth).toBe(false);
    expect(future.body.endOfMonthBalanceIsProjected).toBe(true);
    // current balance (300000 - 20000) minus the Dec27/Jan27/Feb27 occurrences (90000 each)
    expect(future.body.endOfMonthBalanceCents).toBe(280000 - 90000 * 3);
    // only February's own occurrence belongs in February's upcoming list
    expect(future.body.upcomingOccurrences).toHaveLength(1);
    expect(future.body.upcomingOccurrences[0].date).toBe("2027-02-27");

    const current = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(current.body.month).toBe("2026-12");
    expect(current.body.currentBalanceCents).toBe(280000);
  });
});
