import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: mark a transaction as verified", () => {
  beforeEach(resetDb);

  it("lets any member mark verified and then un-verified", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const created = await admin
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "sante", amountCents: 2000, date: "2026-12-01" })
      .expect(201);

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    const verified = await member
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}/verified`)
      .send({ verified: true, version: 1 })
      .expect(200);
    expect(verified.body.verified).toBe(true);

    const unverified = await admin
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}/verified`)
      .send({ verified: false, version: 2 })
      .expect(200);
    expect(unverified.body.verified).toBe(false);
  });

  it("rejects a stale version with a conflict instead of applying it", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "autre", amountCents: 1000, date: "2026-12-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}/verified`)
      .send({ verified: true, version: 1 })
      .expect(200);

    await agent
      .patch(`/api/foyers/${foyer.id}/transactions/${created.body.id}/verified`)
      .send({ verified: false, version: 1 })
      .expect(409);
  });
});
