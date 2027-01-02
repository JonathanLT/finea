import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

// Today is 2026-12-25 (tests/setup.ts): the alert window runs until 2027-01-01.
describe("Proactive alerts (012)", () => {
  let agent: Agent;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  const record = (type: string, category: string, amountCents: number, date = "2026-12-10") =>
    agent.post(`${base}/transactions`).send({ type, category, amountCents, date }).expect(201);
  const repeat = (amountCents: number, startDate: string, note: string, type = "expense") =>
    agent
      .post(`${base}/recurring-rules`)
      .send({
        type,
        category: type === "expense" ? "logement" : "salaire",
        amountCents,
        frequency: "monthly",
        startDate,
        note
      })
      .expect(201);
  const alerts = async () => (await agent.get(`${base}/alerts`).expect(200)).body;

  it("stays silent when nothing is due and the month ends above zero", async () => {
    await record("income", "salaire", 100000);
    expect(await alerts()).toMatchObject({ alerts: [], upcoming: [] });
  });

  it("warns about a negative end of month, with the shortfall", async () => {
    await record("income", "salaire", 10000);
    await repeat(14550, "2026-12-31", "Loyer");
    const { alerts: found } = await alerts();
    expect(found).toEqual([
      {
        key: "negative:2026-12",
        severity: "danger",
        label: "Votre solde estimé en fin de mois sera négatif de 45,50\u00a0€."
      }
    ]);
  });

  it("tells an overdraft that depends on usual spending from a certain one (026)", async () => {
    await record("income", "salaire", 100000, "2026-08-31");
    for (const month of ["09", "10", "11"]) {
      await record("income", "salaire", 31000, `2026-${month}-01`);
      await record("expense", "alimentation", 31000, `2026-${month}-15`);
    }
    await record("expense", "logement", 95000);
    // 50 € left, and 7 days out of 31 of a usual month still to spend: 70 €.
    expect((await alerts()).alerts).toEqual([
      {
        key: "negative-estimated:2026-12",
        severity: "warning",
        label:
          "Avec vos dépenses habituelles, votre solde pourrait être négatif de 20,00\u00a0€ en fin de mois."
      }
    ]);
    const overview = (await agent.get(`${base}/dashboard`).expect(200)).body;
    expect(overview.endOfMonthBalanceCents).toBe(-2000);

    await record("expense", "logement", 5001);
    expect((await alerts()).alerts).toMatchObject([
      {
        key: "negative:2026-12",
        severity: "danger",
        label: expect.stringContaining("70,01\u00a0€")
      }
    ]);
  });

  it("flags only the occurrence whose cumulative effect overdraws the foyer", async () => {
    await record("income", "salaire", 1000);
    await repeat(500, "2026-12-27", "Musique");
    await repeat(700, "2026-12-29", "Train");
    await repeat(1, "2027-01-01", "Mois suivant");
    await repeat(99999, "2027-01-02", "Hors fenêtre");
    const { upcoming } = await alerts();
    expect(
      upcoming.map((o: { label: string; alert: unknown }) => [o.label, o.alert !== null])
    ).toEqual([
      ["Musique", false],
      ["Train", true],
      ["Mois suivant", true]
    ]);
    expect(upcoming[1].alert.label).toBe(
      "Le prélèvement «\u00a0Train\u00a0» du 29 décembre mettra le foyer à découvert de 2,00\u00a0€."
    );
  });

  it("counts an income due the same day, and money recorded ahead of time", async () => {
    await repeat(5000, "2026-12-28", "Assurance");
    await repeat(5000, "2026-12-28", "Salaire", "income");
    expect((await alerts()).upcoming.every((o: { alert: unknown }) => o.alert === null)).toBe(true);

    await record("expense", "loisirs", 1, "2026-12-27");
    expect(
      (await alerts()).upcoming.filter((o: { alert: unknown }) => o.alert !== null)
    ).toHaveLength(1);
  });

  it("alerts at 90 % of a category budget, then once it is exceeded (FR-005)", async () => {
    await record("income", "salaire", 1000000);
    await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 40000 }).expect(204);
    await record("expense", "alimentation", 35999);
    // Another month and another category do not count.
    await record("expense", "alimentation", 90000, "2026-11-30");
    await record("expense", "loisirs", 90000);
    expect((await alerts()).alerts).toEqual([]);

    await record("expense", "alimentation", 1);
    expect((await alerts()).alerts).toEqual([
      {
        key: "budget:alimentation:2026-12:near",
        severity: "warning",
        label:
          "La catégorie Alimentation approche de son budget du mois\u00a0: il reste 40,00\u00a0€."
      }
    ]);

    await record("expense", "alimentation", 4001);
    expect((await alerts()).alerts).toEqual([
      {
        key: "budget:alimentation:2026-12:exceeded",
        severity: "danger",
        label: "La catégorie Alimentation dépasse son budget du mois de 0,01\u00a0€."
      }
    ]);
  });

  it("is refused to someone outside the foyer", async () => {
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    await outsider.get(`${base}/alerts`).expect(403);
  });
});
