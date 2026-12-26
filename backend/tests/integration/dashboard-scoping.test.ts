import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: dashboard access scoping and far-past months", () => {
  beforeEach(resetDb);

  it("rejects a non-member of the foyer", async () => {
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");
    await outsider.get(`/api/foyers/${foyer.id}/dashboard`).expect(403);
  });

  it("shows zero/empty figures for a month before the foyer had any activity, rather than an error", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent.get(`/api/foyers/${foyer.id}/dashboard?month=2020-01`).expect(200);
    expect(res.body).toMatchObject({
      isPastMonth: true,
      endOfMonthBalanceIsProjected: false,
      endOfMonthBalanceCents: 0,
      recordedIncomeCents: 0,
      recordedExpenseCents: 0,
      upcomingOccurrences: []
    });
  });
});
