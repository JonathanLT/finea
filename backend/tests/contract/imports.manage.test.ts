import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

const CSV = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");

describe("Contract: GET/DELETE /api/foyers/:foyerId/imports", () => {
  beforeEach(resetDb);

  it("lists, details, and undoes an import batch with the documented shapes", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const confirmed = await agent
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv: CSV })
      .expect(201);

    const list = await agent.get(`/api/foyers/${foyer.id}/imports`).expect(200);
    expect(list.body).toEqual([expect.objectContaining({ id: confirmed.body.id })]);

    const detail = await agent.get(`/api/foyers/${foyer.id}/imports/${confirmed.body.id}`).expect(200);
    expect(detail.body).toEqual(
      expect.objectContaining({
        id: confirmed.body.id,
        affected: { editedCount: 0, verifiedCount: 0, linkedGoalEntryCount: 0 }
      })
    );

    await agent.delete(`/api/foyers/${foyer.id}/imports/${confirmed.body.id}`).expect(204);
    await agent.delete(`/api/foyers/${foyer.id}/imports/${confirmed.body.id}`).expect(409);
  });
});
