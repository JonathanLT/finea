import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const TOO_MUCH = "Ce montant est trop élevé.";
const BAD_YEAR = "Cette date n'est pas valide. Vérifiez l'année saisie.";
const MAX_CENTS = 2_147_483_647;

describe("Amounts and dates the database cannot hold are refused, not crashed on", () => {
  let agent: ReturnType<typeof request.agent>;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  async function expectRefused(path: string, body: object, message: string) {
    const res = await agent.post(`${base}${path}`).send(body).expect(400);
    expect(res.body.message).toBe(message);
  }

  it("on transactions, up to the exact limits", async () => {
    const valid = { type: "expense", category: "autre", amountCents: 100, date: "2026-12-01" };
    await expectRefused("/transactions", { ...valid, amountCents: MAX_CENTS + 1 }, TOO_MUCH);
    await expectRefused("/transactions", { ...valid, date: "12345-01-01" }, BAD_YEAR);
    await expectRefused("/transactions", { ...valid, date: "0026-12-01" }, BAD_YEAR);

    const { body } = await agent
      .post(`${base}/transactions`)
      .send({ ...valid, amountCents: MAX_CENTS, date: "9999-12-31" })
      .expect(201);
    await agent
      .patch(`${base}/transactions/${body.id}`)
      .send({ amountCents: MAX_CENTS + 1, version: body.version })
      .expect(400);
  });

  it("on recurring rules", async () => {
    const valid = {
      type: "expense",
      category: "logement",
      amountCents: 100,
      frequency: "weekly",
      startDate: "2026-12-01"
    };
    await expectRefused("/recurring-rules", { ...valid, amountCents: MAX_CENTS + 1 }, TOO_MUCH);
    await expectRefused("/recurring-rules", { ...valid, startDate: "0026-12-01" }, BAD_YEAR);
    await expectRefused("/recurring-rules", { ...valid, endDate: "12345-01-01" }, BAD_YEAR);
  });

  it("on savings goals and their entries", async () => {
    const goal = { name: "Vacances", targetAmountCents: 1000 };
    await expectRefused("/savings-goals", { ...goal, targetAmountCents: MAX_CENTS + 1 }, TOO_MUCH);
    await expectRefused("/savings-goals", { ...goal, targetDate: "12345-01-01" }, BAD_YEAR);

    const { body } = await agent.post(`${base}/savings-goals`).send(goal).expect(201);
    const entry = { type: "contribution", amountCents: 5, date: "2026-12-01", version: 1 };
    const entries = `/savings-goals/${body.id}/entries`;
    await expectRefused(entries, { ...entry, amountCents: MAX_CENTS + 1 }, TOO_MUCH);
    await expectRefused(entries, { ...entry, date: "12345-01-01" }, BAD_YEAR);
  });

  it("on filters, while still accepting a year being typed", async () => {
    await agent.get(`${base}/transactions?dateFrom=0002-01-01`).expect(200);
    await agent.get(`${base}/transactions?dateTo=12345-01-01`).expect(400);
    await agent.get(`${base}/dashboard?month=9999-99`).expect(400);
  });
});
