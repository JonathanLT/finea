import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Filtered transaction count (FR-001–FR-007)", () => {
  beforeEach(resetDb);

  it("US1: counts the foyer's total, scoped correctly by type, and never leaks another foyer's rows", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-05" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 2000, date: "2026-12-04" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const total = await agent.get(`/api/foyers/${foyer.id}/transactions/count`).expect(200);
    expect(total.body.count).toBe(3);

    const expenses = await agent
      .get(`/api/foyers/${foyer.id}/transactions/count?type=expense`)
      .expect(200);
    expect(expenses.body.count).toBe(2);

    const income = await agent
      .get(`/api/foyers/${foyer.id}/transactions/count?type=income`)
      .expect(200);
    expect(income.body.count).toBe(1);

    const other = request.agent(app);
    await signInWithGoogle(other, "b@example.com");
    const otherFoyer = await createFoyerAs(other, "Martin");
    await other
      .post(`/api/foyers/${otherFoyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 500, date: "2026-12-01" })
      .expect(201);

    const otherTotal = await other.get(`/api/foyers/${otherFoyer.id}/transactions/count`).expect(200);
    expect(otherTotal.body.count).toBe(1);
  });

  it("US1: stays exact beyond a single infinite-scroll page (>50 rows)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    for (let day = 1; day <= 55; day += 1) {
      const date = `2026-01-${String(day % 28 || 1).padStart(2, "0")}`;
      await agent
        .post(`/api/foyers/${foyer.id}/transactions`)
        .send({ type: "expense", category: "autre", amountCents: 100, date })
        .expect(201);
    }

    const res = await agent.get(`/api/foyers/${foyer.id}/transactions/count`).expect(200);
    expect(res.body.count).toBe(55);

    const page = await agent.get(`/api/foyers/${foyer.id}/transactions?limit=50`).expect(200);
    expect(page.body).toHaveLength(50);
  });

  it("US2: narrows the count when category, date range, and q are combined with type, and reads 0 for no match", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({
        type: "expense",
        category: "alimentation",
        amountCents: 4500,
        date: "2026-01-15",
        note: "Carrefour"
      })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 2000, date: "2026-02-10" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-01-20" })
      .expect(201);

    const combined = await agent
      .get(
        `/api/foyers/${foyer.id}/transactions/count` +
          "?type=expense&category=alimentation&dateFrom=2026-01-01&dateTo=2026-01-31&q=carre"
      )
      .expect(200);
    expect(combined.body.count).toBe(1);

    const noMatch = await agent
      .get(`/api/foyers/${foyer.id}/transactions/count?type=income&category=alimentation`)
      .expect(200);
    expect(noMatch.body.count).toBe(0);
  });

  it("counts what falls due today, even when no list was asked before", async () => {
    const agent = request.agent(app);
    const me = await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    await prisma.recurringRule.create({
      data: {
        foyerId: foyer.id,
        createdByUserId: me.id,
        type: "expense",
        category: "logement",
        amountCents: 90000,
        frequency: "monthly",
        startDate: new Date("2026-12-25")
      }
    });

    const { body } = await agent.get(`/api/foyers/${foyer.id}/transactions/count`).expect(200);
    expect(body).toEqual({ count: 1, incomeCents: 0, expenseCents: 90000 });
  });

  it("US3: reflects a record, an edit out of the active filter, and a delete immediately afterward", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const filtered = () =>
      agent.get(`/api/foyers/${foyer.id}/transactions/count?category=alimentation`).expect(200);

    expect((await filtered()).body.count).toBe(0);

    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 1500, date: "2026-01-10" })
      .expect(201);
    expect((await filtered()).body.count).toBe(1);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ category: "transport", version: created.body.version })
      .expect(200);
    expect((await filtered()).body.count).toBe(0);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ category: "alimentation", version: created.body.version + 1 })
      .expect(200);
    expect((await filtered()).body.count).toBe(1);

    await agent
      .delete(`/api/foyers/${foyer.id}/transactions/${created.body.id}?version=${created.body.version + 2}`)
      .expect(204);
    expect((await filtered()).body.count).toBe(0);
  });
});
