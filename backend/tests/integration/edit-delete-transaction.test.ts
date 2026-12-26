import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: edit or delete a transaction", () => {
  beforeEach(resetDb);

  it("lets any member edit or delete a transaction regardless of who recorded it", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const created = await admin
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    const edited = await member
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ amountCents: 2000, version: 1 })
      .expect(200);
    expect(edited.body.amountCents).toBe(2000);

    await member
      .delete(`/api/foyers/${foyer.id}/transactions/${created.body.id}?version=2`)
      .expect(204);
  });

  it("rejects a non-member from editing or deleting", async () => {
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");
    const created = await owner
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");

    await outsider
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}`)
      .send({ amountCents: 2000, version: 1 })
      .expect(403);
    await outsider
      .delete(`/api/foyers/${foyer.id}/transactions/${created.body.id}?version=1`)
      .expect(403);
  });
});
