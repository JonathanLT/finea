import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: catch problems before anything is saved", () => {
  beforeEach(resetDb);

  it("reports counts, problem rows by position, and creates nothing until confirmed", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const csv = [
      "date,amountCents,type,category,note",
      "2026-11-01,250000,income,salaire,Paie",
      "pas-une-date,999,expense,alimentation,Mauvaise ligne"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);

    expect(preview.body.totalRows).toBe(2);
    expect(preview.body.importCount).toBe(1);
    expect(preview.body.problems).toEqual([{ rowNumber: 2, reason: expect.any(String) }]);
    expect(preview.body.duplicates).toEqual([]);

    const listBefore = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(listBefore.body).toHaveLength(0);

    await agent.post(`/api/foyers/${foyer.id}/imports/confirm`).send({ fileName: "a.csv", csv }).expect(201);

    const listAfter = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(listAfter.body).toHaveLength(1);
  });
});
