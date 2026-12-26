import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

/** Today is 2026-12-25 (tests/setup.ts). */
describe("Opening balance (023)", () => {
  beforeEach(resetDb);

  async function household() {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const { id } = await createFoyerAs(agent, "Dupont");
    const url = `/api/foyers/${id}`;
    return {
      agent,
      url,
      record: (body: object) =>
        agent
          .post(`${url}/transactions`)
          .send({ type: "expense", category: "autre", ...body })
          .expect(201),
      setBalance: (balanceCents: number) => agent.put(`${url}/balance`).send({ balanceCents }),
      overview: async (month = "2026-12") =>
        (await agent.get(`${url}/dashboard?month=${month}`).expect(200)).body as Record<
          string,
          unknown
        >
    };
  }

  it("starts from what the account holds, without inventing an income", async () => {
    const { agent, url, record, setBalance, overview } = await household();
    await setBalance(150000).expect(204);

    expect(await overview()).toMatchObject({
      currentBalanceCents: 150000,
      endOfMonthBalanceCents: 150000,
      recordedIncomeCents: 0,
      recordedExpenseCents: 0
    });
    expect(await overview("2026-11")).toMatchObject({ endOfMonthBalanceCents: 150000 });
    await record({ amountCents: 2000, date: "2026-12-25" });
    expect(await overview()).toMatchObject({ currentBalanceCents: 148000 });

    const { body: foyers } = await agent.get("/api/foyers").expect(200);
    expect(foyers).toMatchObject([{ openingBalanceCents: 150000 }]);
    const { body: activity } = await agent.get(`${url}/activity`).expect(200);
    expect(activity.entries[1]).toMatchObject({
      action: "updated",
      subject: "foyer",
      details: { amountCents: 150000 }
    });
  });

  it("corrects today's balance whatever was recorded, and only once", async () => {
    const { agent, url, record, setBalance, overview } = await household();
    await record({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" });
    await record({ amountCents: 30000, date: "2026-12-10" });
    // Recorded ahead: not on the account yet.
    await record({ amountCents: 7000, date: "2026-12-30" });
    const { body: goal } = await agent
      .post(`${url}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);
    await agent
      .post(`${url}/savings-goals/${goal.id}/entries`)
      .send({ type: "contribution", amountCents: 5000, date: "2026-12-20", version: goal.version })
      .expect(201);
    expect(await overview()).toMatchObject({ currentBalanceCents: 165000 });

    // Two members at once, or one who sends it twice.
    await Promise.all([setBalance(-4250).expect(204), setBalance(-4250).expect(204)]);
    expect(await overview()).toMatchObject({
      currentBalanceCents: -4250,
      endOfMonthBalanceCents: -11250,
      recordedIncomeCents: 200000,
      recordedExpenseCents: 37000
    });
  });

  it("refuses an amount that cannot be stored, and anyone from outside", async () => {
    const { url, record, setBalance, overview } = await household();
    await record({ amountCents: 2_000_000_000, date: "2026-12-01" });
    await setBalance(2_000_000_000).expect(400);
    await setBalance(12.5).expect(400);
    expect(await overview()).toMatchObject({ currentBalanceCents: -2_000_000_000 });

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    await outsider.put(`${url}/balance`).send({ balanceCents: 1 }).expect(403);
  });
});
