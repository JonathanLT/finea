import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: foyer scoping (FR-010)", () => {
  beforeEach(resetDb);

  it("rejects a non-member from viewing the transaction list", async () => {
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");
    await owner
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");

    await outsider.get(`/api/foyers/${foyer.id}/transactions`).expect(403);
  });
});
