import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: importing alongside existing transactions", () => {
  beforeEach(resetDb);

  it("adds imported transactions alongside existing ones without altering them", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "admin@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    const existing = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1200, date: "2026-12-15" })
      .expect(201);

    const csv = ["date,amountCents,type,category,note", "2026-11-01,250000,income,salaire,Paie"].join("\n");
    await agent.post(`/api/foyers/${foyer.id}/imports/confirm`).send({ fileName: "a.csv", csv }).expect(201);

    const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(2);
    const unchanged = list.body.find((t: { id: string }) => t.id === existing.body.id);
    expect(unchanged).toEqual(existing.body);
  });
});
