import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

const CSV = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");

describe("User Story 3: every member can see past imports", () => {
  beforeEach(resetDb);

  it("lets a non-admin member list imports and view a detail with affected counts", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const confirmed = await admin
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv: CSV })
      .expect(201);

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    const list = await member.get(`/api/foyers/${foyer.id}/imports`).expect(200);
    expect(list.body).toHaveLength(1);

    const [{ id: transactionId }] = (await member.get(`/api/foyers/${foyer.id}/transactions`).expect(200)).body;
    await member
      .patch(`/api/foyers/${foyer.id}/transactions/${transactionId}/verified`)
      .send({ verified: true, version: 1 })
      .expect(200);

    const detail = await member.get(`/api/foyers/${foyer.id}/imports/${confirmed.body.id}`).expect(200);
    expect(detail.body.affected).toEqual({ editedCount: 1, verifiedCount: 1, linkedGoalEntryCount: 0 });
  });
});
