import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: validation on defining a recurring rule", () => {
  beforeEach(resetDb);

  it("rejects a zero or negative amount", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 0, frequency: "monthly", startDate: "2026-09-01" })
      .expect(400);
  });

  it("rejects a category that doesn't belong to the given type", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "salaire", amountCents: 1000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(400);
  });
});
