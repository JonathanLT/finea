import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: deactivate, reactivate, and delete a recurring rule", () => {
  beforeEach(resetDb);

  it("stops generation while deactivated, resumes going forward only on reactivation, and keeps transactions on delete", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-11-01" })
      .expect(201);

    // Deactivate right after the Nov/Dec catch-up: 2 transactions exist.
    const deactivated = await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}/active`)
      .send({ active: false, version: created.body.version })
      .expect(200);

    const whileDeactivated = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(whileDeactivated.body).toHaveLength(2);

    // Reactivating does not retroactively generate what elapsed while deactivated.
    const reactivated = await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}/active`)
      .send({ active: true, version: deactivated.body.version })
      .expect(200);

    const afterReactivate = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(afterReactivate.body).toHaveLength(2);

    await agent
      .delete(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}?version=${reactivated.body.version}`)
      .expect(204);

    const afterDelete = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(afterDelete.body).toHaveLength(2);
    expect(afterDelete.body.every((t: { recurringRuleId: string | null }) => t.recurringRuleId === null)).toBe(true);

    const rules = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(rules.body).toHaveLength(0);
  });

  it("never charges what fell due during the pause, but does charge an occurrence due on the day it resumes", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const url = `/api/foyers/${foyer.id}/recurring-rules`;
    const { body: rule } = await agent
      .post(url)
      .send({ type: "expense", category: "loisirs", amountCents: 2990, frequency: "weekly", startDate: "2026-12-21" })
      .expect(201);
    await agent.patch(`${url}/${rule.id}/active`).send({ active: false, version: rule.version }).expect(200);

    vi.setSystemTime("2027-01-11T12:00:00Z");
    const { body: resumed } = await agent
      .patch(`${url}/${rule.id}/active`)
      .send({ active: true, version: rule.version + 1 })
      .expect(200);
    expect(resumed.nextOccurrenceDate).toBe("2027-01-11");

    const { body: transactions } = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(transactions.map((t: { date: string }) => t.date)).toEqual(["2027-01-11", "2026-12-21"]);
  });
});
