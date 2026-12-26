import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: recognize recurring spending and set it up automatically", () => {
  beforeEach(resetDb);

  it("offers a monthly repeating pattern as one recurring group, and confirming it creates a real RecurringRule", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const csv = [
      "date,amountCents,type,category,note",
      "2026-09-05,80000,expense,logement,Loyer",
      "2026-10-05,80000,expense,logement,Loyer",
      "2026-11-05,80000,expense,logement,Loyer"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);

    expect(preview.body.recurringGroups).toHaveLength(1);
    const group = preview.body.recurringGroups[0];
    expect(group).toEqual(
      expect.objectContaining({
        type: "expense",
        category: "logement",
        amountCents: 80000,
        frequency: "monthly",
        rowNumbers: [1, 2, 3]
      })
    );

    await agent.post(`/api/foyers/${foyer.id}/imports/confirm`).send({ fileName: "a.csv", csv }).expect(201);

    const rules = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(rules.body).toHaveLength(1);
    expect(rules.body[0]).toEqual(
      expect.objectContaining({ frequency: "monthly", amountCents: 80000, category: "logement" })
    );

    // Reading the list also runs the existing catch-up generation (transactions.service.ts),
    // so later occurrences up to today are picked up automatically alongside the 3 imported
    // ones — exactly what research.md #5 intends: the import is indistinguishable from a
    // manually-created RecurringRule.
    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(transactions.body.length).toBeGreaterThanOrEqual(3);
    for (const t of transactions.body) {
      expect(t.recurringRuleId).toBe(rules.body[0].id);
    }
  });
});
