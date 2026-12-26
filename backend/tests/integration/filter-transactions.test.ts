import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: view and filter the foyer's transaction history", () => {
  beforeEach(resetDb);

  it("shows every transaction recorded by any member of the foyer to any member", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    await admin
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "alimentation", amountCents: 3000, date: "2026-12-02" })
      .expect(201);

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);
    await member
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "autres_revenus", amountCents: 5000, date: "2026-12-03" })
      .expect(201);

    const list = await member.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toHaveLength(2);
  });
});
