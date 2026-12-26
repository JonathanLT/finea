import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("What one member recorded (035)", () => {
  beforeEach(resetDb);

  it("filters the list, the totals and the analyses, and members add up to the foyer", async () => {
    const alice = request.agent(app);
    const bob = request.agent(app);
    const stranger = request.agent(app);
    await signInWithGoogle(alice, "alice@example.com");
    const foyer = await createFoyerAs(alice, "Dupont");
    const { token } = await inviteAndGetToken(alice, foyer.id, "bob@example.com");
    await signInWithGoogle(bob, "bob@example.com");
    await bob.post(`/api/invitations/${token}/accept`).expect(200);
    await signInWithGoogle(stranger, "eve@example.com");
    const elsewhere = await createFoyerAs(stranger, "Ailleurs");

    const url = `/api/foyers/${foyer.id}`;
    const record = (agent: typeof alice, amountCents: number, date: string, type = "expense") =>
      agent
        .post(`${url}/transactions`)
        .send({ type, category: type === "expense" ? "loisirs" : "salaire", amountCents, date })
        .expect(201);
    await record(alice, 1000, "2026-12-02");
    await record(alice, 250000, "2026-11-30", "income");
    await record(bob, 2500, "2026-12-03");
    await record(bob, 700, "2026-11-04");

    const ids = Object.fromEntries(
      (await alice.get(`${url}/members`)).body.map((m: { email: string; userId: string }) => [
        m.email.split("@")[0],
        m.userId
      ])
    );
    const eve = (await stranger.get("/api/auth/me")).body.id;

    const list = await alice.get(`${url}/transactions?member=${ids.bob}`).expect(200);
    expect(list.body.map((t: { amountCents: number }) => t.amountCents)).toEqual([2500, 700]);
    const totals = async (query: string) =>
      (await alice.get(`${url}/transactions/count?${query}`).expect(200)).body;
    expect(await totals(`member=${ids.bob}`)).toMatchObject({ count: 2, expenseCents: 3200 });
    expect(await totals(`member=${ids.alice}`)).toMatchObject({ expenseCents: 1000 });
    expect(await totals("")).toMatchObject({ count: 4, expenseCents: 4200, incomeCents: 250000 });
    // Someone else's id opens nothing, here or there.
    expect(await totals(`member=${eve}`)).toMatchObject({ count: 0 });
    await stranger.get(`${url}/transactions?member=${ids.bob}`).expect(403);

    const period = "dateFrom=2026-11-01&dateTo=2026-12-31";
    const byCategory = await alice.get(`${url}/expenses-by-category?${period}&member=${ids.bob}`);
    expect(byCategory.body).toEqual([{ category: "loisirs", amountCents: 3200 }]);

    const monthly = async (query = "") =>
      (await alice.get(`${url}/monthly-totals?month=2026-12&count=3${query}`).expect(200)).body;
    expect(await monthly(`&member=${ids.bob}`)).toEqual([
      { month: "2026-10", isPastMonth: true, recordedIncomeCents: 0, recordedExpenseCents: 0 },
      { month: "2026-11", isPastMonth: true, recordedIncomeCents: 0, recordedExpenseCents: 700 },
      { month: "2026-12", isPastMonth: false, recordedIncomeCents: 0, recordedExpenseCents: 2500 }
    ]);
    expect((await monthly())[1]).toMatchObject({
      recordedIncomeCents: 250000,
      recordedExpenseCents: 700
    });
    await alice.get(`${url}/monthly-totals?month=2026-12&count=500`).expect(400);
    await alice.get(`/api/foyers/${elsewhere.id}/monthly-totals?month=2026-12&count=3`).expect(403);
  });
});
