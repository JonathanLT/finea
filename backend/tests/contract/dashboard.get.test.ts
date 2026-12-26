import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Contract: GET /api/foyers/{foyerId}/dashboard", () => {
  beforeEach(resetDb);

  it("returns the current month's overview shape for a member", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(res.body).toMatchObject({
      month: expect.stringMatching(/^\d{4}-\d{2}$/),
      isPastMonth: false,
      currentBalanceCents: expect.any(Number),
      recordedIncomeCents: expect.any(Number),
      recordedExpenseCents: expect.any(Number),
      endOfMonthBalanceCents: expect.any(Number),
      endOfMonthBalanceIsProjected: true,
      upcomingOccurrences: []
    });
  });

  it("rejects a malformed month query parameter", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent.get(`/api/foyers/${foyer.id}/dashboard?month=not-a-month`).expect(400);
  });

  it("rejects a non-member of the foyer", async () => {
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");
    await outsider.get(`/api/foyers/${foyer.id}/dashboard`).expect(403);
  });
});
