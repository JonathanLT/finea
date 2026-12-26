import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

// Today is 2026-12-25 (tests/setup.ts).
describe("Custom categories (032)", () => {
  let agent: Agent;
  let foyerId: string;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    foyerId = (await createFoyerAs(agent, "Dupont")).id;
    base = `/api/foyers/${foyerId}`;
  });

  const list = async () => {
    const foyers = (await agent.get("/api/foyers").expect(200)).body;
    return foyers[0].categories as { id: string; type: string; name: string; archived: boolean }[];
  };
  async function add(name: string, type = "expense") {
    await agent.post(`${base}/categories`).send({ name, type }).expect(204);
    return (await list()).find((category) => category.name === name)!.id;
  }
  const spend = (category: string, amountCents: number, extra = {}, status = 201) =>
    agent
      .post(`${base}/transactions`)
      .send({ type: "expense", category, amountCents, date: "2026-12-10", ...extra })
      .expect(status);

  it("works wherever a category of the app does (US1)", async () => {
    const kids = await add("Enfants");
    await spend(kids, 9500);
    await agent.put(`${base}/budgets/${kids}`).send({ amountCents: 10000 }).expect(204);

    expect((await agent.get(`${base}/transactions?category=${kids}`)).body).toHaveLength(1);
    expect((await agent.get(`${base}/transactions/count?q=enfant`)).body.count).toBe(1);
    expect((await agent.get(`${base}/budgets`)).body).toContainEqual({
      category: kids,
      budgetCents: 10000,
      carriedCents: 0,
      carryOver: false,
      spentCents: 9500
    });
    expect((await agent.get(`${base}/alerts`)).body.alerts).toContainEqual(
      expect.objectContaining({ label: expect.stringContaining("catégorie Enfants approche") })
    );
    expect((await agent.get(`${base}/dashboard`)).body.everydaySpending).toMatchObject([
      { category: kids, estimatedCents: 500 }
    ]);
    await agent
      .post(`${base}/recurring-rules`)
      .send({
        type: "expense",
        category: kids,
        amountCents: 5000,
        frequency: "monthly",
        startDate: "2027-01-05"
      })
      .expect(201);
    expect((await agent.get(`${base}/exports/recurring-rules`)).text).toContain("Enfants");
  });

  it("is recognised when an export is imported again (US1, scenario 4)", async () => {
    const kids = await add("Enfants & école");
    await spend(kids, 1250, { note: "Cantine" });
    const csv = (await agent.get(`${base}/exports/transactions`).expect(200)).text;
    await prisma.transaction.deleteMany();
    await agent.post(`${base}/imports/confirm`).send({ fileName: "export.csv", csv }).expect(201);
    expect(await prisma.transaction.findFirst()).toMatchObject({ category: kids, note: "Cantine" });
  });

  it("refuses a name already taken, whatever the case and accents (US1, scenario 3)", async () => {
    await add("Bébé");
    for (const name of ["bebe", "ALIMENTATION", "Épargne"]) {
      const { body } = await agent
        .post(`${base}/categories`)
        .send({ name, type: "expense" })
        .expect(409);
      expect(body.message).toBe("Cette catégorie existe déjà.");
    }
    await agent.post(`${base}/categories`).send({ name: " ", type: "expense" }).expect(400);
  });

  it("only sorts its own type", async () => {
    const rent = await add("Loyers perçus", "income");
    await spend(rent, 1000, {}, 400);
    await spend(rent, 1000, { type: "income" });
    await agent.put(`${base}/budgets/${rent}`).send({ amountCents: 1 }).expect(400);
  });

  it("renames the past, and hides without changing any total (US2)", async () => {
    const works = await add("Travaux");
    await spend(works, 20000);
    await agent.put(`${base}/budgets/${works}`).send({ amountCents: 1000 }).expect(204);

    await agent.patch(`${base}/categories/${works}`).send({ name: "Rénovation" }).expect(204);
    await agent.delete(`${base}/categories/${works}`).expect(204);
    expect(await list()).toEqual([
      { id: works, type: "expense", name: "Rénovation", archived: true }
    ]);
    const { body } = await agent.get(
      `${base}/expenses-by-category?dateFrom=2026-12-01&dateTo=2026-12-31`
    );
    expect(body).toEqual([{ category: works, amountCents: 20000 }]);
    const budgets = (await agent.get(`${base}/budgets`)).body as { category: string }[];
    expect(budgets.map(({ category }) => category)).not.toContain(works);
    // Noted offline before it was deleted.
    await spend(works, 100);
    await agent.delete(`${base}/categories/${works}`).expect(404);

    expect(await add("Rénovation")).toBe(works);
    const { entries } = (await agent.get(`${base}/activity`)).body;
    expect(
      entries
        .filter(({ subject }: { subject: string }) => subject === "category")
        .map(({ action, details }: { action: string; details: { name: string } }) => [
          action,
          details.name
        ])
    ).toEqual([
      ["created", "Rénovation"],
      ["deleted", "Rénovation"],
      ["updated", "Rénovation"],
      ["created", "Travaux"]
    ]);
  });

  it("stays inside its foyer (FR-006)", async () => {
    const kids = await add("Enfants");
    const other = request.agent(app);
    await signInWithGoogle(other, "b@example.com");
    const theirs = `/api/foyers/${(await createFoyerAs(other, "Martin")).id}`;
    await other
      .post(`${theirs}/transactions`)
      .send({ type: "expense", category: kids, amountCents: 1, date: "2026-12-10" })
      .expect(400);
    await other.patch(`${theirs}/categories/${kids}`).send({ name: "x" }).expect(404);
    await other.delete(`${base}/categories/${kids}`).expect(403);
    expect((await other.get("/api/foyers")).body[0].categories).toEqual([]);
  });
});
