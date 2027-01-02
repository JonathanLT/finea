import request, { type Agent } from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { emailSender } from "../../src/lib/emailSender.js";
import { prisma } from "../../src/lib/prisma.js";
import { sendDueNotifications } from "../../src/modules/notifications/notifications.service.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const NB = "\u00a0";

describe("Low point of the month (047)", () => {
  let agent: Agent;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  const record = async (type: string, amountCents: number, date: string, more = {}) =>
    (
      await agent
        .post(`${base}/transactions`)
        .send({
          type,
          category: type === "income" ? "salaire" : "loisirs",
          amountCents,
          date,
          ...more
        })
        .expect(201)
    ).body;
  const repeat = async (type: string, amountCents: number, startDate: string, note: string) =>
    (
      await agent
        .post(`${base}/recurring-rules`)
        .send({
          type,
          category: type === "income" ? "salaire" : "logement",
          amountCents,
          frequency: "monthly",
          startDate,
          note
        })
        .expect(201)
    ).body;
  const threshold = (amountCents: unknown, by = agent) =>
    by.put(`${base}/alert-threshold`).send({ amountCents });
  const alerts = async () => (await agent.get(`${base}/alerts`).expect(200)).body;
  const daily = async () => (await agent.get(`${base}/daily-projection`).expect(200)).body;
  const monthEnd = async () =>
    (await agent.get(`${base}/dashboard`).expect(200)).body.endOfMonthBalanceCents;
  const onDay = async (date: string) =>
    (await daily()).days.find((day: { date: string }) => day.date === date);

  /** The spec's example: 900 €, rent on the 12th, pay on the 28th, 440 € of food until the 31st. */
  async function liveLikeTheExample(budgetCents = 44000) {
    await record("income", 90000, "2026-12-01");
    await repeat("expense", 80000, "2026-12-12", "Loyer");
    await repeat("income", 210000, "2026-12-28", "Salaire");
    // 22 days out of 31 are left: the whole month's budget is 620 €.
    const amountCents = Math.round((budgetCents * 31) / 22);
    if (budgetCents > 0) {
      await agent.put(`${base}/budgets/alimentation`).send({ amountCents }).expect(204);
    }
  }

  it("gives the low point of the example, its movements, and the same end of month", async () => {
    await liveLikeTheExample();
    const { lowPoint, days } = await daily();
    expect(lowPoint).toEqual({ date: "2026-12-27", amountCents: -26000, projected: true });
    expect(days).toHaveLength(22);
    expect(days.at(-1)).toMatchObject({ date: "2026-12-31", balanceCents: 176000 });
    expect(await monthEnd()).toBe(176000);
    expect(await onDay("2026-12-12")).toEqual({
      date: "2026-12-12",
      balanceCents: 4000,
      estimatedCents: 2000,
      movements: [{ date: "2026-12-12", category: "logement", note: "Loyer", effectCents: -80000 }]
    });
    const before = await prisma.transaction.count();
    expect((await alerts()).lowPoint).toEqual({ ...lowPoint, belowThreshold: true });
    expect(await prisma.transaction.count()).toBe(before);
  });

  it("counts what is recorded ahead, goals and savings, but not a transfer between accounts", async () => {
    await record("income", 100000, "2026-12-01");
    await agent
      .post(`${base}/accounts`)
      .send({ name: "Livret", kind: "savings", balanceCents: 0 })
      .expect(204);
    await agent
      .post(`${base}/accounts`)
      .send({ name: "Joint", kind: "current", balanceCents: 0 })
      .expect(204);
    const { accounts } = (await agent.get("/api/foyers")).body[0];
    const [savings, joint] = ["Livret", "Joint"].map(
      (name) => accounts.find((account: { name: string }) => account.name === name).id
    );
    await record("expense", 10000, "2026-12-15", { note: "Cadeau" });
    const transfer = { category: "virement", accountId: null };
    await record("transfer", 20000, "2026-12-16", { ...transfer, toAccountId: savings });
    await record("transfer", 30000, "2026-12-17", { ...transfer, toAccountId: joint });
    await agent.post(`${base}/savings-goals`).send({ name: "Vacances" }).expect(201);
    const [goal] = (await agent.get(`${base}/savings-goals`)).body;
    const { id: userId } = (await agent.get("/api/auth/me")).body;
    await prisma.goalEntry.create({
      data: {
        foyerId: base.split("/").at(-1)!,
        goalId: goal.id,
        type: "contribution",
        amountCents: 5000,
        date: new Date("2026-12-18"),
        recordedByUserId: userId
      }
    });
    const skipped = await repeat("expense", 7000, "2026-12-20", "Sautée");
    await prisma.recurringRule.update({
      where: { id: skipped.id },
      data: { lastGeneratedUntil: new Date("2026-12-20") }
    });

    expect((await onDay("2026-12-14")).balanceCents).toBe(100000);
    expect((await onDay("2026-12-15")).balanceCents).toBe(90000);
    expect((await onDay("2026-12-16")).balanceCents).toBe(70000);
    expect(await onDay("2026-12-17")).toMatchObject({ balanceCents: 70000, movements: [] });
    expect(await onDay("2026-12-18")).toMatchObject({
      balanceCents: 65000,
      movements: [{ note: "Vacances", effectCents: -5000 }]
    });
    expect((await daily()).days.at(-1).balanceCents).toBe(65000);
    expect(await monthEnd()).toBe(65000);
  });

  it("looks 7 days ahead at the end of a month", async () => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    await record("income", 50000, "2026-12-01");
    await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 31000 }).expect(204);
    await repeat("expense", 60000, "2027-01-03", "Loyer");
    const { days, lowPoint } = await daily();
    expect(days.map((day: { estimatedCents: number }) => day.estimatedCents)).toEqual(
      Array(8).fill(1000)
    );
    expect(lowPoint).toEqual({ date: "2027-01-06", amountCents: -18000, projected: true });
    expect(days[1].balanceCents).toBe(await monthEnd());
    expect((await alerts()).alerts).toMatchObject([
      {
        key: "low:2026-12:certain",
        label: `Votre solde devrait passer sous zéro le 3 janvier, et descendre à -180,00${NB}€ le 6 janvier.`
      }
    ]);
  });

  it("warns about a dip that depends on usual spending", async () => {
    await liveLikeTheExample();
    expect((await alerts()).alerts).toEqual([
      {
        key: "low:2026-12:estimated",
        severity: "warning",
        label: `Avec vos dépenses habituelles, votre solde pourrait descendre à -260,00${NB}€ le 27 décembre.`
      }
    ]);
  });

  it("is more serious about a certain one", async () => {
    await liveLikeTheExample(0);
    await record("expense", 15000, "2026-12-20");
    expect((await alerts()).alerts).toEqual([
      {
        key: "low:2026-12:certain",
        severity: "danger",
        label: `Votre solde devrait descendre à -50,00${NB}€ le 20 décembre.`
      }
    ]);
  });

  it("speaks of the threshold only, above zero, and applies a new one at once", async () => {
    await liveLikeTheExample(0);
    expect((await alerts()).alerts).toEqual([]);
    await threshold(20000).expect(204);
    expect(await alerts()).toMatchObject({
      lowPoint: { amountCents: 10000, belowThreshold: true },
      alerts: [
        {
          key: "low:2026-12:threshold",
          severity: "warning",
          label: `Votre solde devrait descendre à 100,00${NB}€ le 12 décembre, sous le seuil de 200,00${NB}€ que vous avez choisi.`
        }
      ]
    });
    await threshold(10000).expect(204);
    expect((await alerts()).alerts).toEqual([]);
  });

  it("speaks of today when nothing lower is expected", async () => {
    await record("income", 5000, "2026-12-01");
    await threshold(6000).expect(204);
    expect((await alerts()).alerts[0].label).toMatch(/^Votre solde est de 50,00\s€ aujourd'hui/);
    await record("expense", 5100, "2026-12-02");
    await repeat("income", 10000, "2026-12-20", "Salaire");
    expect((await alerts()).alerts[0]).toMatchObject({
      severity: "danger",
      label: `Votre solde est négatif aujourd'hui${NB}: -1,00${NB}€.`
    });
  });

  it("leaves the end of the month to its own alert, unless it says less", async () => {
    await record("income", 10000, "2026-12-01");
    await record("expense", 12000, "2026-12-31");
    expect((await alerts()).alerts.map(({ key }: { key: string }) => key)).toEqual([
      "negative:2026-12"
    ]);
    // In its last days, everyday spending of the next month adds nothing to it either.
    await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 31000 }).expect(204);
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    expect((await daily()).lowPoint.date).toBe("2027-01-06");
    expect((await alerts()).alerts.map(({ key }: { key: string }) => key)).toEqual([
      "negative:2026-12"
    ]);
  });

  it("does not hide a certain overdraft behind a milder alert about the last day", async () => {
    await record("income", 10000, "2026-12-01");
    await record("expense", 11000, "2026-12-12");
    await record("income", 11000, "2026-12-13");
    await agent.put(`${base}/budgets/alimentation`).send({ amountCents: 31000 }).expect(204);
    const { alerts: found } = await alerts();
    expect(found).toMatchObject([
      { key: "negative-estimated:2026-12", severity: "warning" },
      {
        key: "low:2026-12:certain",
        severity: "danger",
        label: expect.stringMatching(/sous zéro le 12 décembre, et descendre à .* le 31 décembre/)
      }
    ]);
  });

  it("is emailed once a month for each situation, however it moves", async () => {
    await liveLikeTheExample();
    await agent.patch("/api/auth/me").send({ notifyAlerts: true }).expect(200);
    const send = vi.mocked(emailSender.send).mockClear();
    const about = () =>
      send.mock.calls
        .map(([, email]) => JSON.stringify(email.body))
        .filter((b) => /descendre/.test(b));
    await sendDueNotifications();
    expect(about()).toHaveLength(1);
    await record("expense", 100, "2026-12-26");
    await sendDueNotifications();
    expect(about()).toHaveLength(1);
    await record("expense", 20000, "2026-12-20");
    await sendDueNotifications();
    expect(about()).toHaveLength(2);
  });

  it("lets any member choose the threshold, and nobody else", async () => {
    const foyerId = base.split("/").at(-1)!;
    const { token } = await inviteAndGetToken(agent, foyerId, "b@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "b@example.com", token);
    await threshold(20000, member).expect(204);
    await threshold(20000, member).expect(204);
    expect((await agent.get("/api/foyers")).body[0].alertThresholdCents).toBe(20000);
    const { entries } = (await agent.get(`${base}/activity`)).body;
    expect(
      entries.filter(({ details }: { details: object }) => "thresholdCents" in details)
    ).toMatchObject([{ subject: "foyer", details: { thresholdCents: 20000 } }]);

    const refused = await threshold(-1).expect(400);
    expect(refused.body.message).toMatch(/négatif/);
    for (const wrong of [1.5, "12", null, 3e9]) await threshold(wrong).expect(400);

    const stranger = request.agent(app);
    await signInWithGoogle(stranger, "z@example.com");
    await threshold(1, stranger).expect(403);
    await stranger.get(`${base}/daily-projection`).expect(403);
    await request(app).get(`${base}/daily-projection`).expect(401);
  });
});
