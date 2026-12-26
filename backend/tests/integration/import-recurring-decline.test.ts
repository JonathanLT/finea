import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: decline a suggested recurring group", () => {
  beforeEach(resetDb);

  it("imports the group's rows as plain individual transactions when its key is declined", async () => {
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
    const groupKey = preview.body.recurringGroups[0].key;

    await agent
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv, declinedRecurringGroupKeys: [groupKey] })
      .expect(201);

    const rules = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(rules.body).toHaveLength(0);

    const transactions = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(transactions.body).toHaveLength(3);
    for (const t of transactions.body) {
      expect(t.recurringRuleId).toBeNull();
    }
  });
});
