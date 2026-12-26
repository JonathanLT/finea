import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: FR-012 — a foyer may never end up with members but no admin", () => {
  beforeEach(resetDb);

  it("blocks the sole admin from leaving directly while a regular member remains", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    const leaveRes = await admin.delete(`/api/foyers/${foyer.id}/members/me`).expect(409);
    expect(leaveRes.body.message).toMatch(/nommez un autre administrateur/i);
  });

  it("blocks the sole admin from deleting directly while a regular member remains", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin2@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "member2@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member2@example.com", token);

    const deleteRes = await admin.delete(`/api/foyers/${foyer.id}`).expect(409);
    expect(deleteRes.body.message).toMatch(/autres membres/i);
  });

  it("an admin who is sole member is blocked from the bare leave action and must delete instead", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "solo-admin@example.com");
    const foyer = await createFoyerAs(admin, "Solo");

    await admin.delete(`/api/foyers/${foyer.id}/members/me`).expect(409);
    await admin.delete(`/api/foyers/${foyer.id}`).expect(204);
  });

  it("lets an admin leave normally once another admin exists", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin3@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "member3@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member3@example.com", token);
    const memberUserId = (await admin.get(`/api/foyers/${foyer.id}/members`).expect(200)).body.find(
      (m: { email: string }) => m.email === "member3@example.com"
    ).userId;

    await admin
      .patch(`/api/foyers/${foyer.id}/members/${memberUserId}/role`)
      .send({ role: "admin" })
      .expect(200);
    await admin.delete(`/api/foyers/${foyer.id}/members/me`).expect(204);

    const members = await member.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(members.body).toEqual([
      expect.objectContaining({ email: "member3@example.com", role: "admin" })
    ]);
  });
});
