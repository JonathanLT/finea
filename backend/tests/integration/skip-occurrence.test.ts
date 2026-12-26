import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
// tests/setup.ts sets today to 2026-12-25.
const input = {
  type: "expense",
  category: "loisirs",
  amountCents: 5000,
  frequency: "monthly",
  startDate: "2026-11-28",
  note: "Piscine"
};

describe("Skipping an occurrence (036)", () => {
  const agent = request.agent(app);
  let url: string;
  let rules: string;

  beforeEach(async () => {
    await resetDb();
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    url = `/api/foyers/${foyer.id}`;
    rules = `${url}/recurring-rules`;
  });
  afterEach(() => void vi.setSystemTime(new Date("2026-12-25T12:00:00Z")));

  const projected = async (month: string) =>
    (await agent.get(`${url}/dashboard?month=${month}`).expect(200)).body;

  it("leaves it out of the balance and of what is recorded, then goes on", async () => {
    const { body: rule } = await agent.post(rules).send(input).expect(201);
    expect(rule).toMatchObject({ nextOccurrenceDate: "2026-12-28", skippedDates: [] });
    const before = await projected("2027-01");

    const { body: skipped } = await agent
      .post(`${rules}/${rule.id}/skip`)
      .send({ date: "2026-12-28", version: rule.version })
      .expect(200);
    expect(skipped).toMatchObject({
      nextOccurrenceDate: "2027-01-28",
      skippedDates: ["2026-12-28"]
    });
    const after = await projected("2027-01");
    // Not one everyday expense more: only the occurrence goes.
    expect(after.upcomingOccurrences).toHaveLength(1);
    expect((await projected("2026-12")).upcomingOccurrences).toEqual([]);
    expect((await agent.get(`${url}/alerts`)).body.upcoming).toEqual([]);

    // Undone: exactly as before (SC-002).
    const { body: restored } = await agent
      .delete(`${rules}/${rule.id}/skip?version=${skipped.version}`)
      .expect(200);
    expect(restored).toMatchObject({ nextOccurrenceDate: "2026-12-28", skippedDates: [] });
    expect(await projected("2027-01")).toEqual(before);

    // Skipped again, and the days go by.
    await agent
      .post(`${rules}/${rule.id}/skip`)
      .send({ date: "2026-12-28", version: restored.version })
      .expect(200);
    vi.setSystemTime(new Date("2027-02-01T12:00:00Z"));
    await signInWithGoogle(agent, "a@example.com"); // The session is over by then.
    const { body: list } = await agent.get(`${url}/transactions`).expect(200);
    expect(list.map((t: { date: string }) => t.date)).toEqual(["2027-01-28", "2026-11-28"]);
    expect((await agent.get(rules)).body[0].skippedDates).toEqual([]);

    const { body: activity } = await agent.get(`${url}/activity`).expect(200);
    expect(activity.entries.map((e: { details: object }) => e.details).slice(0, 3)).toMatchObject([
      { skippedDate: "2026-12-28" },
      { restored: true },
      { note: "Piscine" }
    ]);
  });

  it("skips one after the other, but never one that is not the next", async () => {
    const { body: rule } = await agent.post(rules).send(input).expect(201);
    const skip = (date: string, version: number) =>
      agent.post(`${rules}/${rule.id}/skip`).send({ date, version });
    await skip("2027-01-28", rule.version).expect(409);
    const { body: once } = await skip("2026-12-28", rule.version).expect(200);
    // Another member's click on what they still see.
    await skip("2026-12-28", rule.version).expect(409);
    const { body: twice } = await skip("2027-01-28", once.version).expect(200);
    expect(twice.skippedDates).toEqual(["2026-12-28", "2027-01-28"]);

    const { body: paused } = await agent
      .patch(`${rules}/${rule.id}/active`)
      .send({ active: false, version: twice.version })
      .expect(200);
    await skip("2027-02-28", paused.version).expect(409);
    const { body: resumed } = await agent
      .patch(`${rules}/${rule.id}/active`)
      .send({ active: true, version: paused.version })
      .expect(200);
    expect(resumed.nextOccurrenceDate).toBe("2027-02-28");

    const { body: weekly } = await agent
      .patch(`${rules}/${rule.id}`)
      .send({ frequency: "weekly", version: resumed.version })
      .expect(200);
    // As if nothing had been skipped: the week after the last one recorded.
    expect(weekly).toMatchObject({ skippedDates: [], nextOccurrenceDate: "2026-12-05" });
  });

  it("stays within the household", async () => {
    const { body: rule } = await agent.post(rules).send(input).expect(201);
    const stranger = request.agent(app);
    await signInWithGoogle(stranger, "eve@example.com");
    const other = await createFoyerAs(stranger, "Ailleurs");
    const send = { date: "2026-12-28", version: rule.version };
    await stranger.post(`${rules}/${rule.id}/skip`).send(send).expect(403);
    await stranger
      .post(`/api/foyers/${other.id}/recurring-rules/${rule.id}/skip`)
      .send(send)
      .expect(404);
  });
});
