import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

// Today is 2026-12-25 (tests/setup.ts).
describe("Accounts and transfers (033)", () => {
  let agent: Agent;
  let base: string;
  let joint: string;
  let savings: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    await agent.put(`${base}/balance`).send({ balanceCents: 100000 }).expect(204);
    joint = await addAccount("Compte joint", "current", 50000);
    savings = await addAccount("Livret A", "savings", 300000);
  });

  const accounts = async () =>
    (await agent.get("/api/foyers").expect(200)).body[0].accounts as {
      id: string;
      name: string;
      archived: boolean;
    }[];
  async function addAccount(name: string, kind: string, balanceCents: number) {
    await agent.post(`${base}/accounts`).send({ name, kind, balanceCents }).expect(204);
    return (await accounts()).find((account) => account.name === name)!.id;
  }
  const record = (body: object, status = 201) =>
    agent
      .post(`${base}/transactions`)
      .send({ type: "expense", category: "autre", date: "2026-12-10", ...body })
      .expect(status);
  const transfer = (body: object, status = 201) =>
    record({ type: "transfer", category: "virement", ...body }, status);
  const dashboard = async () => (await agent.get(`${base}/dashboard`).expect(200)).body;
  async function balances() {
    const { accounts } = await dashboard();
    return Object.fromEntries(
      accounts.map(({ id, balanceCents }: { id: string | null; balanceCents: number }) => [
        id === joint ? "joint" : id === savings ? "savings" : "main",
        balanceCents
      ])
    );
  }

  it("keeps a balance per account, savings aside (US1)", async () => {
    await record({ amountCents: 2000 });
    await record({ amountCents: 3000, accountId: joint });
    await record({ type: "income", category: "salaire", amountCents: 700, accountId: joint });
    expect(await balances()).toEqual({ main: 98000, joint: 47700, savings: 300000 });
    expect((await dashboard()).currentBalanceCents).toBe(98000 + 47700);

    await agent.put(`${base}/balance`).send({ balanceCents: 1, accountId: joint }).expect(204);
    expect(await balances()).toEqual({ main: 98000, joint: 1, savings: 300000 });
    expect((await agent.get(`${base}/transactions?account=principal`)).body).toHaveLength(1);
    expect((await agent.get(`${base}/transactions/count?account=${joint}`)).body.count).toBe(2);
  });

  it("moves money without spending it (US2)", async () => {
    await transfer({ amountCents: 20000, toAccountId: savings });
    await transfer({ amountCents: 500, accountId: joint, toAccountId: null });
    expect(await balances()).toEqual({ main: 80500, joint: 49500, savings: 320000 });

    expect(await dashboard()).toMatchObject({
      currentBalanceCents: 130000,
      recordedIncomeCents: 0,
      recordedExpenseCents: 0
    });
    expect((await agent.get(`${base}/transactions/count`)).body).toEqual({
      count: 2,
      incomeCents: 0,
      expenseCents: 0
    });
    const { body } = await agent.get(
      `${base}/expenses-by-category?dateFrom=2026-12-01&dateTo=2026-12-31`
    );
    expect(body).toEqual([]);
  });

  it("counts a planned transfer to savings in the projection and the overdraft alert (US2)", async () => {
    const rule = { type: "transfer", category: "virement", frequency: "monthly" };
    const plan = (body: object) =>
      agent
        .post(`${base}/recurring-rules`)
        .send({ ...rule, ...body })
        .expect(201);
    const { body: first } = await plan({
      amountCents: 20000,
      startDate: "2026-12-28",
      toAccountId: savings
    });
    // Between two everyday accounts: nothing changes for the foyer.
    await plan({ amountCents: 700, startDate: "2026-12-28", accountId: joint });
    expect(await dashboard()).toMatchObject({
      currentBalanceCents: 150000,
      endOfMonthBalanceCents: 130000
    });

    await agent.put(`${base}/balance`).send({ balanceCents: -40000 }).expect(204);
    // PostgreSQL now holds it after the other one: the order of a same day must not change.
    await agent
      .patch(`${base}/recurring-rules/${first.id}`)
      .send({ note: "Épargne", version: first.version })
      .expect(200);
    const { upcoming } = (await agent.get(`${base}/alerts`)).body;
    expect(
      upcoming.map((o: { effectCents: number; alert: unknown }) => [
        o.effectCents,
        Boolean(o.alert)
      ])
    ).toEqual([
      [-20000, true],
      [0, false]
    ]);
  });

  it("refuses what makes no sense, and other foyers' accounts (FR-003, FR-008)", async () => {
    await record({ amountCents: 1, accountId: savings }, 400);
    await transfer({ amountCents: 1 }, 400);
    await transfer({ amountCents: 1, accountId: joint, toAccountId: joint }, 400);
    await record({ type: "transfer", amountCents: 1, toAccountId: joint }, 400);
    await agent
      .post(`${base}/accounts`)
      .send({ name: "livret a", kind: "savings", balanceCents: 0 })
      .expect(409);

    const other = request.agent(app);
    await signInWithGoogle(other, "b@example.com");
    const theirs = `/api/foyers/${(await createFoyerAs(other, "Martin")).id}`;
    await other
      .post(`${theirs}/transactions`)
      .send({
        type: "expense",
        category: "autre",
        amountCents: 1,
        date: "2026-12-10",
        accountId: joint
      })
      .expect(400);
    await other.put(`${theirs}/balance`).send({ balanceCents: 0, accountId: joint }).expect(404);
    await other.delete(`${theirs}/accounts/${joint}`).expect(404);
    expect((await other.get(`${theirs}/dashboard`)).body.accounts).toEqual([]);
  });

  it("turns a transfer into an expense and back", async () => {
    const { body } = await transfer({ amountCents: 1000, toAccountId: savings });
    const edit = (version: number, changes: object) =>
      agent.patch(`${base}/transactions/${body.id}`).send({ version, ...changes });
    const expense = await edit(1, { type: "expense", category: "autre" }).expect(200);
    expect(expense.body.toAccountId).toBeNull();
    expect(await balances()).toEqual({ main: 99000, joint: 50000, savings: 300000 });
    await edit(2, { type: "transfer", category: "virement", toAccountId: joint }).expect(200);
    expect(await balances()).toEqual({ main: 99000, joint: 51000, savings: 300000 });
  });

  it("only hides an account that served, once it is empty", async () => {
    const unused = await addAccount("Erreur", "current", 999);
    await agent.delete(`${base}/accounts/${unused}`).expect(204);
    await transfer({ amountCents: 1000, accountId: joint });
    await agent.delete(`${base}/accounts/${joint}`).expect(409);
    await agent.put(`${base}/balance`).send({ balanceCents: 0, accountId: joint }).expect(204);
    await agent.delete(`${base}/accounts/${joint}`).expect(204);
    expect((await accounts()).map(({ name, archived }) => [name, archived])).toEqual([
      ["Compte joint", true],
      ["Livret A", false]
    ]);
    // Noted offline before: it counts, and the balance says where.
    await record({ amountCents: 500, accountId: joint });
    expect(await balances()).toMatchObject({ joint: -500 });
  });

  it("reads the statement of one account, transfers seen from its side (US3)", async () => {
    await record({ amountCents: 4590, note: "Courses" });
    await transfer({ amountCents: 20000, toAccountId: joint });
    const statement = (...rows: string[]) => ["Date;Libellé;Montant", ...rows].join("\n");
    const preview = async (accountId: string | null, csv: string) =>
      (
        await agent
          .post(`${base}/imports/preview`)
          .send({ fileName: "r.csv", csv, accountId })
          .expect(200)
      ).body;

    const main = statement("11/12/2026;CB SUPER U;-45,90", "11/12/2026;VIR JOINT;-200,00");
    expect((await preview(null, main)).importCount).toBe(0);
    const other = statement("11/12/2026;CB SUPER U;-45,90", "11/12/2026;VIR RECU;200,00");
    expect((await preview(joint, other)).importCount).toBe(1);

    await agent
      .post(`${base}/imports/confirm`)
      .send({ fileName: "r.csv", csv: other, accountId: joint, verify: true })
      .expect(201);
    expect(await balances()).toEqual({
      main: 100000 - 4590 - 20000,
      joint: 50000 + 20000 - 4590,
      savings: 300000
    });
    await agent
      .post(`${base}/imports/preview`)
      .send({ fileName: "r.csv", csv: main, accountId: savings })
      .expect(400);
  });

  it("does not take the bank's word 'Virement' for a transfer between accounts", async () => {
    const csv =
      "Date;Type;Libellé;Montant\n11/12/2026;Virement;Salaire;1500,00\n11/12/2026;Carte;Pain;-2,00";
    await agent.post(`${base}/imports/confirm`).send({ fileName: "r.csv", csv }).expect(201);
    expect(await prisma.transaction.findMany({ where: { note: "Salaire" } })).toMatchObject([
      { type: "income", amountCents: 150000 }
    ]);
  });

  it("exports and reads back the accounts (FR-007)", async () => {
    await transfer({ amountCents: 1000, accountId: joint, toAccountId: savings, note: "Mars" });
    await record({ amountCents: 300, accountId: joint });
    const before = await balances();
    const csv = (await agent.get(`${base}/exports/transactions`).expect(200)).text;
    expect(csv).toContain("Vers le compte");
    await prisma.transaction.deleteMany();
    await agent.post(`${base}/imports/confirm`).send({ fileName: "e.csv", csv }).expect(201);
    expect(await balances()).toEqual(before);
  });

  it("disappears with its foyer", async () => {
    await transfer({ amountCents: 1000, toAccountId: savings });
    await prisma.foyer.deleteMany();
    expect(await prisma.account.count()).toBe(0);
  });
});
