import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("PATCH /api/foyers/:foyerId/recurring-rules/:ruleId", () => {
  beforeEach(resetDb);

  it("requires foyer membership", async () => {
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");
    const created = await owner
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    await outsider
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ amountCents: 90000, version: 1 })
      .expect(403);
  });

  it("has no next occurrence after its end date, until that end date is removed", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01", endDate: "2026-12-10" })
      .expect(201);
    expect(created.body).toMatchObject({ endDate: "2026-12-10", nextOccurrenceDate: null });

    const res = await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ endDate: null, version: created.body.version })
      .expect(200);
    expect(res.body).toMatchObject({ endDate: null, nextOccurrenceDate: "2027-01-01" });
  });

  it("edits an existing rule and increments its version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    const res = await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ amountCents: 90000, version: created.body.version })
      .expect(200);

    expect(res.body).toMatchObject({ amountCents: 90000, version: created.body.version + 1 });
  });
});
