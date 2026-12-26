import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET /api/foyers/:foyerId/transactions", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app).get("/api/foyers/00000000-0000-0000-0000-000000000000/transactions").expect(401);
  });

  it("filters by type, category, and date range", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-05" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 200000, date: "2026-12-01" })
      .expect(201);

    const byType = await agent.get(`/api/foyers/${foyer.id}/transactions?type=income`).expect(200);
    expect(byType.body).toHaveLength(1);
    expect(byType.body[0].type).toBe("income");

    const byCategory = await agent
      .get(`/api/foyers/${foyer.id}/transactions?category=transport`)
      .expect(200);
    expect(byCategory.body).toHaveLength(1);
    expect(byCategory.body[0].category).toBe("transport");

    const byDate = await agent
      .get(`/api/foyers/${foyer.id}/transactions?dateFrom=2026-12-03`)
      .expect(200);
    expect(byDate.body).toHaveLength(1);
    expect(byDate.body[0].date).toBe("2026-12-05");
  });

  it("reads a long list again in one go, as the app does after a change", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    await agent.get(`/api/foyers/${foyer.id}/transactions?limit=1001`).expect(200);
  });

  it("paginates with limit and offset, newest first, with no limit returning everything", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    for (const date of ["2026-12-01", "2026-12-02", "2026-12-03"]) {
      await agent
        .post(`/api/foyers/${foyer.id}/transactions`)
        .send({ type: "expense", category: "autre", amountCents: 1000, date })
        .expect(201);
    }

    const page1 = await agent.get(`/api/foyers/${foyer.id}/transactions?limit=2`).expect(200);
    expect(page1.body.map((t: { date: string }) => t.date)).toEqual(["2026-12-03", "2026-12-02"]);

    const page2 = await agent
      .get(`/api/foyers/${foyer.id}/transactions?limit=2&offset=2`)
      .expect(200);
    expect(page2.body.map((t: { date: string }) => t.date)).toEqual(["2026-12-01"]);

    const all = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(all.body).toHaveLength(3);
  });

  it("filters by q against the note, case-insensitively", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 4500, date: "2026-12-05", note: "Carrefour" })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-06", note: "Métro" })
      .expect(201);

    const found = await agent.get(`/api/foyers/${foyer.id}/transactions?q=carre`).expect(200);
    expect(found.body).toHaveLength(1);
    expect(found.body[0].note).toBe("Carrefour");
  });

  it("finds an amount however it is typed, and totals what it found", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const url = `/api/foyers/${foyer.id}/transactions`;
    const base = { category: "autre", type: "expense", date: "2026-12-05" };
    await agent.post(url).send({ ...base, amountCents: 123450, note: "Vélo" }).expect(201);
    await agent.post(url).send({ ...base, amountCents: 4500, note: "Lot 1234,50" }).expect(201);
    await agent.post(url).send({ ...base, amountCents: 2_000_000_000 }).expect(201);
    await agent.post(url).send({ ...base, amountCents: 2_000_000_000 }).expect(201);
    const count = async (q: string) =>
      (await agent.get(`${url}/count`).query({ q }).expect(200)).body as unknown;

    // As typed, as shown by the list, and as part of a note.
    expect(await count("1234,50")).toEqual({ count: 2, incomeCents: 0, expenseCents: 127950 });
    expect(await count("-1\u202f234,50\u00a0€")).toMatchObject({ count: 1 });
    expect(await count("1234")).toMatchObject({ count: 1 });
    // Above what one amount can be: the first as a search, the second as a total.
    expect(await count("99999999999")).toMatchObject({ count: 0 });
    expect(await count("20000000")).toMatchObject({ count: 2, expenseCents: 4_000_000_000 });
  });
});
