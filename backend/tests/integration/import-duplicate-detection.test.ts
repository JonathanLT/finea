import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: duplicate detection", () => {
  beforeEach(resetDb);

  it("excludes a row matching an existing transaction's (type, amountCents, date, note) on both preview and confirm", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1200, date: "2026-11-05", note: "Métro" })
      .expect(201);

    const csv = [
      "date,amountCents,type,category,note",
      "2026-11-05,1200,expense,transport,Métro",
      "2026-11-06,1200,expense,transport,Métro"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);
    expect(preview.body.importCount).toBe(1);
    expect(preview.body.duplicates).toEqual([{ rowNumber: 1, reason: expect.any(String) }]);

    const confirmed = await agent
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv })
      .expect(201);
    expect(confirmed.body.duplicateCount).toBe(1);
    expect(confirmed.body.importedCount).toBe(1);

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(2);
  });

  it("excludes a row matching an earlier row in the same file", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const csv = [
      "date,amountCents,type,category,note",
      "2026-11-05,1200,expense,transport,Métro",
      "2026-11-05,1200,expense,transport,Métro"
    ].join("\n");

    const preview = await agent
      .post(`/api/foyers/${foyer.id}/imports/preview`)
      .send({ fileName: "a.csv", csv })
      .expect(200);
    expect(preview.body.importCount).toBe(1);
    expect(preview.body.duplicates).toEqual([{ rowNumber: 2, reason: expect.any(String) }]);
  });
});
