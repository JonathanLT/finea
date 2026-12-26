import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Activity log (014)", () => {
  beforeEach(resetDb);

  async function setUp() {
    const agent = request.agent(app);
    const me = await signInWithGoogle(agent, "a@example.com");
    const base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
    const log = async () =>
      (await agent.get(`${base}/activity`).expect(200)).body.entries.map(
        (e: { action: string; subject: string }) => `${e.subject} ${e.action}`
      );
    return { agent, me, base, log };
  }

  it("records who created, changed and deleted what, newest first, and outlives the element", async () => {
    const { agent, base, log } = await setUp();
    await agent
      .patch("/api/auth/me")
      .send({ firstName: "Camille", lastName: "Martin" })
      .expect(200);
    const { body: tx } = await agent
      .post(`${base}/transactions`)
      .send({
        type: "expense",
        category: "loisirs",
        amountCents: 4200,
        date: "2026-12-10",
        note: "Cinéma"
      })
      .expect(201);
    vi.setSystemTime("2026-12-25T12:01:00Z");
    await agent
      .patch(`${base}/transactions/${tx.id}`)
      .send({ amountCents: 4500, version: 1 })
      .expect(200);
    vi.setSystemTime("2026-12-25T12:02:00Z");
    await agent.delete(`${base}/transactions/${tx.id}?version=2`).expect(204);
    await agent.patch("/api/auth/me").send({ firstName: "Autre" }).expect(200);

    expect(await log()).toEqual([
      "transaction deleted",
      "transaction updated",
      "transaction created"
    ]);
    const { body } = await agent.get(`${base}/activity`).expect(200);
    expect(body.hasMore).toBe(false);
    expect(body.entries[0]).toMatchObject({
      actorName: "Camille Martin",
      details: {
        type: "expense",
        category: "loisirs",
        amountCents: 4500,
        date: "2026-12-10",
        note: "Cinéma"
      }
    });
  });

  it("covers rules, goals, budgets, members, the foyer, and one line per import", async () => {
    const { agent, me, base, log } = await setUp();
    let minute = 0;
    const later = () => vi.setSystemTime(Date.UTC(2026, 11, 25, 12, ++minute));

    const { body: rule } = await agent
      .post(`${base}/recurring-rules`)
      .send({
        type: "expense",
        category: "logement",
        amountCents: 100,
        frequency: "monthly",
        startDate: "2027-01-01"
      });
    later();
    await agent
      .patch(`${base}/recurring-rules/${rule.id}/active`)
      .send({ active: false, version: 1 })
      .expect(200);
    later();
    await agent.delete(`${base}/recurring-rules/${rule.id}?version=2`).expect(204);
    later();
    const { body: goal } = await agent.post(`${base}/savings-goals`).send({ name: "Vacances" });
    later();
    await agent
      .post(`${base}/savings-goals/${goal.id}/entries`)
      .send({ type: "contribution", amountCents: 500, date: "2026-12-10", version: 1 })
      .expect(201);
    later();
    await agent.delete(`${base}/savings-goals/${goal.id}?version=2`).expect(204);
    later();
    await agent.put(`${base}/budgets/loisirs`).send({ amountCents: 100 }).expect(204);
    later();
    await agent.patch(base).send({ currency: "CHF" }).expect(200);
    later();
    const csv =
      "type,category,amountCents,date\nexpense,loisirs,100,2026-12-01\nexpense,loisirs,200,2026-12-02";
    const { body: batch } = await agent
      .post(`${base}/imports/confirm`)
      .send({ fileName: "a.csv", csv })
      .expect(201);
    later();
    await agent.delete(`${base}/imports/${batch.id}`).expect(204);
    later();
    const { token } = await inviteAndGetToken(agent, base.split("/").pop()!, "b@example.com");
    later();
    const other = request.agent(app);
    const { id: otherId } = await signInWithGoogle(other, "b@example.com", token);
    later();
    await agent.delete(`${base}/members/${otherId}`).expect(204);

    expect((await log()).reverse()).toEqual([
      "recurring_rule created",
      "recurring_rule updated",
      "recurring_rule deleted",
      "savings_goal created",
      "savings_goal updated",
      "savings_goal deleted",
      "budget updated",
      "foyer updated",
      "import imported",
      "import import_undone",
      "member invited",
      "member joined",
      "member removed"
    ]);
    expect(me.id).not.toBe(otherId);
  });

  it("logs nothing for a refused change", async () => {
    const { agent, base, log } = await setUp();
    const { body: tx } = await agent
      .post(`${base}/transactions`)
      .send({ type: "expense", category: "loisirs", amountCents: 100, date: "2026-12-10" });
    await agent
      .patch(`${base}/transactions/${tx.id}`)
      .send({ amountCents: 200, version: 9 })
      .expect(409);
    await agent.delete(`${base}/transactions/${tx.id}?version=9`).expect(409);
    expect(await log()).toEqual(["transaction created"]);
  });

  it("pages through a long history, and is refused outside the foyer", async () => {
    const { agent, base } = await setUp();
    const foyerId = base.split("/").pop()!;
    await prisma.activityEntry.createMany({
      data: Array.from({ length: 31 }, (_, i) => ({
        foyerId,
        actorName: `n${i}`,
        action: "created" as const,
        subject: "transaction" as const,
        details: {},
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i))
      }))
    });
    const first = (await agent.get(`${base}/activity`).expect(200)).body;
    expect(first.hasMore).toBe(true);
    expect(first.entries[0].actorName).toBe("n30");
    const second = (
      await agent
        .get(`${base}/activity`)
        .query({ before: first.entries.at(-1).createdAt })
        .expect(200)
    ).body;
    expect(second).toMatchObject({ hasMore: false, entries: [{ actorName: "n0" }] });

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    await outsider.get(`${base}/activity`).expect(403);
  });
});
