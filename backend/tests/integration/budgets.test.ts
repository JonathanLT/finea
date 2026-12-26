import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Category budgets (019)", () => {
  beforeEach(resetDb);
  afterEach(() => void vi.setSystemTime(new Date("2026-12-25T12:00:00Z")));

  it("adds up the expenses of a period by category", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    for (const [type, category, amountCents, date] of [
      ["expense", "loisirs", 100, "2026-11-30"],
      ["expense", "loisirs", 200, "2026-12-01"],
      ["expense", "loisirs", 300, "2026-12-31"],
      ["expense", "epargne", 400, "2026-12-15"],
      ["income", "salaire", 500, "2026-12-15"]
    ]) {
      await agent
        .post(`${base}/transactions`)
        .send({ type, category, amountCents, date })
        .expect(201);
    }
    const url = `${base}/expenses-by-category?dateFrom=2026-12-01&dateTo=2026-12-31`;
    const { body } = await agent.get(url).expect(200);
    expect(body).toHaveLength(2);
    expect(body).toContainEqual({ category: "loisirs", amountCents: 500 });
    expect(body).toContainEqual({ category: "epargne", amountCents: 400 });

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    await outsider.get(url).expect(403);
  });

  it("sets, replaces and removes a budget, next to what the month has spent", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    const of = async (category: string, month?: string) => {
      const { body } = await agent.get(`${base}/budgets`).query({ month }).expect(200);
      return body.find((b: { category: string }) => b.category === category);
    };

    expect(await of("loisirs")).toEqual({
      category: "loisirs",
      budgetCents: null,
      carriedCents: 0,
      carryOver: false,
      spentCents: 0
    });
    await agent.put(`${base}/budgets/loisirs`).send({ amountCents: 10000 }).expect(204);
    await agent.put(`${base}/budgets/loisirs`).send({ amountCents: 12000 }).expect(204);
    await agent
      .post(`${base}/transactions`)
      .send({ type: "expense", category: "loisirs", amountCents: 4500, date: "2026-12-10" })
      .expect(201);
    expect(await of("loisirs")).toEqual({
      category: "loisirs",
      budgetCents: 12000,
      carriedCents: 0,
      carryOver: false,
      spentCents: 4500
    });
    expect((await of("loisirs", "2026-11")).spentCents).toBe(0);

    await agent.delete(`${base}/budgets/loisirs`).expect(204);
    await agent.delete(`${base}/budgets/loisirs`).expect(204);
    expect((await of("loisirs")).budgetCents).toBeNull();
  });

  it("keeps the budget of past months, and carries over what they left (037)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    const of = async (month: string) => {
      const { body } = await agent.get(`${base}/budgets`).query({ month }).expect(200);
      return body.find((b: { category: string }) => b.category === "loisirs");
    };
    const spend = (amountCents: number, date: string) =>
      agent
        .post(`${base}/transactions`)
        .send({ type: "expense", category: "loisirs", amountCents, date })
        .expect(201);
    const set = (amountCents: number, carryOver?: boolean) =>
      agent.put(`${base}/budgets/loisirs`).send({ amountCents, carryOver }).expect(204);

    vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
    await set(10000, true);
    await spend(3000, "2026-12-04");
    expect(await of("2027-01")).toMatchObject({ budgetCents: 10000, carriedCents: 0 });

    vi.setSystemTime(new Date("2027-01-02T12:00:00Z"));
    expect(await of("2027-01")).toMatchObject({ budgetCents: 10000, carriedCents: 7000 });
    await set(12000, true);
    await spend(17500, "2027-01-02");
    // 175 of 190: an alert that counts what was carried.
    const { body } = await agent.get(`${base}/alerts`).set("Accept-Language", "fr").expect(200);
    expect(body.alerts.map((a: { key: string }) => a.key)).toContain("budget:loisirs:2027-01:near");
    expect(await of("2026-12")).toMatchObject({ budgetCents: 10000, carriedCents: 0 });
    expect(await of("2026-11")).toMatchObject({ budgetCents: null });

    // The projection expects the usual amount, not what was left (FR-005).
    const { body: overview } = await agent.get(`${base}/dashboard?month=2027-02`).expect(200);
    expect(overview.everydaySpending).toMatchObject([
      { category: "loisirs", source: "budget", referenceCents: 12000 }
    ]);

    await agent.delete(`${base}/budgets/loisirs`).expect(204);
    expect(await of("2027-01")).toMatchObject({ budgetCents: null, carriedCents: 0 });
    expect(await of("2026-12")).toMatchObject({ budgetCents: 10000, carryOver: true });
  });

  it("refuses an amount of zero, savings and incomes, and anyone outside the foyer", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    await agent.put(`${base}/budgets/loisirs`).send({ amountCents: 0 }).expect(400);
    await agent.put(`${base}/budgets/epargne`).send({ amountCents: 100 }).expect(400);
    await agent.put(`${base}/budgets/salaire`).send({ amountCents: 100 }).expect(400);

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    await outsider.get(`${base}/budgets`).expect(403);
    await outsider.put(`${base}/budgets/loisirs`).send({ amountCents: 100 }).expect(403);
    await outsider.delete(`${base}/budgets/loisirs`).expect(403);
  });
});
