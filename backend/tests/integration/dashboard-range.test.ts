import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
beforeEach(resetDb);

// tests/setup.ts sets today to 2026-12-25.
it("gives several months at once, each as it is on its own (039)", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  const post = (path: string, body: object) => agent.post(`${base}/${path}`).send(body).expect(201);
  await post("recurring-rules", {
    type: "expense",
    category: "logement",
    amountCents: 90000,
    frequency: "monthly",
    startDate: "2026-10-28"
  });
  for (const [type, category, amountCents, date] of [
    ["income", "salaire", 500000, "2026-10-01"],
    ["expense", "loisirs", 4550, "2026-11-10"],
    ["expense", "loisirs", 1050, "2027-01-10"]
  ]) {
    await post("transactions", { type, category, amountCents, date });
  }
  await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 31000 }).expect(204);

  const url = `${base}/dashboard/range`;
  const { body } = await agent.get(`${url}?month=2027-02&count=5`).expect(200);
  const months = ["2026-10", "2026-11", "2026-12", "2027-01", "2027-02"];
  expect(body.map((o: { month: string }) => o.month)).toEqual(months);
  for (const [i, month] of months.entries()) {
    expect(body[i]).toEqual((await agent.get(`${base}/dashboard?month=${month}`).expect(200)).body);
  }
  // Past, current and to come: not the same figure five times.
  expect(
    new Set(body.map((o: { endOfMonthBalanceCents: number }) => o.endOfMonthBalanceCents)).size
  ).toBe(5);

  await agent.get(`${url}?month=2027-02&count=25`).expect(400);
  await agent.get(`${url}?count=2`).expect(400);
  const stranger = request.agent(app);
  await signInWithGoogle(stranger, "eve@example.com");
  await stranger.get(`${url}?month=2027-02&count=5`).expect(403);
});
