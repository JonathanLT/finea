import type { Application } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

async function setupFoyerWithMember(app: Application) {
  const admin = request.agent(app);
  await signInWithGoogle(admin, "admin@example.com");
  const foyer = await createFoyerAs(admin, "Dupont");
  const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");

  const member = request.agent(app);
  await signInWithGoogle(member, "member@example.com", token);
  const memberUserId = (
    await member.get(`/api/foyers/${foyer.id}/members`).expect(200)
  ).body.find((m: { email: string }) => m.email === "member@example.com").userId;

  return { admin, member, foyer, memberUserId };
}

describe("DELETE /api/foyers/:foyerId/members/:userId, PATCH .../role", () => {
  beforeEach(resetDb);

  it("lets the admin remove another member", async () => {
    const { admin, foyer, memberUserId } = await setupFoyerWithMember(app);
    await admin.delete(`/api/foyers/${foyer.id}/members/${memberUserId}`).expect(204);
    const members = await admin.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(members.body).toHaveLength(1);
  });

  it("lets the admin promote a member to admin without losing their own admin role", async () => {
    const { admin, foyer, memberUserId } = await setupFoyerWithMember(app);
    const res = await admin
      .patch(`/api/foyers/${foyer.id}/members/${memberUserId}/role`)
      .send({ role: "admin" })
      .expect(200);
    expect(res.body).toMatchObject({ userId: memberUserId, role: "admin" });

    const members = await admin.get(`/api/foyers/${foyer.id}/members`).expect(200);
    const adminMembership = members.body.find((m: { email: string }) => m.email === "admin@example.com");
    expect(adminMembership.role).toBe("admin");
  });

  it("lets an admin remove another admin, since the caller themselves remains", async () => {
    const { admin, foyer, memberUserId } = await setupFoyerWithMember(app);
    await admin
      .patch(`/api/foyers/${foyer.id}/members/${memberUserId}/role`)
      .send({ role: "admin" })
      .expect(200);

    await admin.delete(`/api/foyers/${foyer.id}/members/${memberUserId}`).expect(204);
    const members = await admin.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(members.body).toHaveLength(1);
  });

  it("rejects an admin removing themselves via the generic remove-member endpoint", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "solo-admin2@example.com");
    const foyer = await createFoyerAs(admin, "Solo");
    const selfId = (await admin.get(`/api/foyers/${foyer.id}/members`).expect(200)).body[0].userId;

    await admin.delete(`/api/foyers/${foyer.id}/members/${selfId}`).expect(403);
  });

  it("rejects an admin targeting their own userId for a role change", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "solo-admin@example.com");
    const foyer = await createFoyerAs(admin, "Solo");
    const selfId = (await admin.get(`/api/foyers/${foyer.id}/members`).expect(200)).body[0].userId;

    await admin
      .patch(`/api/foyers/${foyer.id}/members/${selfId}/role`)
      .send({ role: "admin" })
      .expect(403);
  });
});
