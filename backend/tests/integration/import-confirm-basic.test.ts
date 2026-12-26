import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: bring past transactions into Finéa", () => {
  beforeEach(resetDb);

  it("confirms a CSV of past transactions into an empty foyer as real, attributed transactions", async () => {
    const agent = request.agent(app);
    const admin = await signInWithGoogle(agent, "admin@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const csv = [
      "date,amountCents,type,category,note",
      "2026-11-01,250000,income,salaire,Paie de novembre",
      "2026-11-05,4500,expense,alimentation,Courses"
    ].join("\n");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "historique.csv", csv })
      .expect(201);

    expect(res.body.importedCount).toBe(2);

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(2);
    for (const t of list.body) {
      expect(t.recordedByUserId).toBe(admin.id);
      expect(t.foyerId).toBe(foyer.id);
      expect(t.verified).toBe(false);
    }
    expect(
      list.body.map((t: { amountCents: number }) => t.amountCents).sort((a: number, b: number) => a - b)
    ).toEqual([4500, 250000]);
  });
});
