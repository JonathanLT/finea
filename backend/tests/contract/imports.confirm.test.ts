import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

const CSV = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");

describe("Contract: POST /api/foyers/:foyerId/imports/confirm", () => {
  beforeEach(resetDb);

  it("returns an ImportBatchDetail shape on success", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const res = await agent
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "test.csv", csv: CSV })
      .expect(201);

    expect(res.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        foyerId: foyer.id,
        createdByUserId: expect.any(String),
        fileName: "test.csv",
        totalRows: 1,
        importedCount: 1,
        duplicateCount: 0,
        problemCount: 0,
        undoneAt: null,
        createdAt: expect.any(String),
        affected: { editedCount: 0, verifiedCount: 0, linkedGoalEntryCount: 0 }
      })
    );
  });
});
