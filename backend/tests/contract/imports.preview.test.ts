import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

const CSV = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");

describe("Contract: POST /api/foyers/:foyerId/imports/preview", () => {
  beforeEach(resetDb);

  it("returns an ImportPreview shape without creating anything", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "test.csv", csv: CSV })
      .expect(200);

    expect(res.body).toEqual({
      fileName: "test.csv",
      totalRows: 1,
      importCount: 1,
      verifiableCount: 0,
      duplicates: [],
      missingOccurrences: [],
      problems: [],
      labels: [],
      recurringGroups: [],
      goalMappings: []
    });

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(0);
  });
});
