import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: upcoming recurring charges for the rest of the month", () => {
  beforeEach(resetDb);

  it("lists an active rule's later-this-month occurrence, excludes a deactivated rule and a later month's occurrence", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const thisMonth = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "loisirs", amountCents: 4000, frequency: "monthly", startDate: "2026-12-30" })
      .expect(201);

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "loisirs", amountCents: 1500, frequency: "yearly", startDate: "2027-01-15" })
      .expect(201);

    let res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    let dates = res.body.upcomingOccurrences.map((o: { date: string }) => o.date);
    expect(dates).toContain("2026-12-30");
    expect(dates).not.toContain("2027-01-15");

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${thisMonth.body.id}/active`)
      .send({ active: false, version: thisMonth.body.version })
      .expect(200);

    res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    dates = res.body.upcomingOccurrences.map((o: { date: string }) => o.date);
    expect(dates).not.toContain("2026-12-30");
  });

  it("excludes an already-generated occurrence from the upcoming list and reflects it in recorded totals instead", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "loisirs", amountCents: 2500, frequency: "monthly", startDate: "2026-12-23" })
      .expect(201);

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(res.body.recordedExpenseCents).toBe(2500);
    expect(res.body.upcomingOccurrences).toHaveLength(0);
  });
});
