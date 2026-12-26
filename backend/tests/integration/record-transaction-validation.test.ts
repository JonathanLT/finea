import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: transaction validation (FR-001)", () => {
  beforeEach(resetDb);

  it("rejects a zero or negative amount", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 0, date: "2026-12-01" })
      .expect(400);

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: -500, date: "2026-12-01" })
      .expect(400);
  });

  it("rejects a category that does not belong to the given type", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "transport", amountCents: 1000, date: "2026-12-01" })
      .expect(400);
  });
});
