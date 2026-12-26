import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

// Today is 2026-12-25 (tests/setup.ts): 7 days out of 31 are left.
describe("Realistic projection (026)", () => {
  let agent: Agent;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  const record = (type: string, category: string, amountCents: number, date: string) =>
    agent.post(`${base}/transactions`).send({ type, category, amountCents, date }).expect(201);
  const overview = async (month = "2026-12") =>
    (await agent.get(`${base}/dashboard?month=${month}`).expect(200)).body;

  /** 1 000 € kept since August, and 310 € of food each month since. */
  async function liveThreeMonths() {
    await record("income", "salaire", 193000, "2026-08-31");
    for (const month of ["09", "10", "11"]) {
      await record("expense", "alimentation", 31000, `2026-${month}-15`);
    }
  }

  it("takes everyday spending off the current month and those to come, not off the past", async () => {
    await liveThreeMonths();
    expect(await overview()).toMatchObject({
      currentBalanceCents: 100000,
      recordedExpenseCents: 0,
      endOfMonthBalanceCents: 100000 - 7000,
      upcomingOccurrences: [],
      everydaySpending: [
        {
          category: "alimentation",
          source: "history",
          referenceCents: 31000,
          estimatedCents: 7000
        }
      ]
    });
    expect(await overview("2027-01")).toMatchObject({
      endOfMonthBalanceCents: 100000 - 7000 - 31000,
      everydaySpending: [{ estimatedCents: 38000 }]
    });
    expect(await overview("2026-11")).toMatchObject({
      endOfMonthBalanceCents: 100000,
      everydaySpending: []
    });
  });

  it("follows a budget as soon as it is set, and what is recorded ahead (US2, scenario 3)", async () => {
    await liveThreeMonths();
    await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 15500 }).expect(204);
    await record("expense", "alimentation", 14000, "2026-12-30");
    expect(await overview()).toMatchObject({
      endOfMonthBalanceCents: 100000 - 14000 - 1500,
      everydaySpending: [{ source: "budget", referenceCents: 15500, estimatedCents: 1500 }]
    });
  });

  it("counts once an expense that became a recurring one", async () => {
    await record("income", "salaire", 1000000, "2026-08-31");
    for (const month of ["09", "10", "11"]) {
      await record("expense", "logement", 80000, `2026-${month}-28`);
    }
    await agent
      .post(`${base}/recurring-rules`)
      .send({
        type: "expense",
        category: "logement",
        amountCents: 80000,
        frequency: "monthly",
        startDate: "2026-12-28"
      })
      .expect(201);
    expect((await overview()).endOfMonthBalanceCents).toBe(760000 - 80000);
    expect((await overview("2027-01")).endOfMonthBalanceCents).toBe(760000 - 160000);
  });

  it("changes nothing for a foyer without a budget nor a whole month (SC-003)", async () => {
    await record("income", "salaire", 100000, "2026-11-02");
    await record("expense", "alimentation", 30000, "2026-11-10");
    expect(await overview("2027-03")).toMatchObject({
      endOfMonthBalanceCents: 70000,
      everydaySpending: []
    });
  });
});
