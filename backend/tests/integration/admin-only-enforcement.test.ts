import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: only the admin can manage membership", () => {
  beforeEach(resetDb);

  it("rejects a non-admin member on invite, remove, role-change, and cancel", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const { token, invitationId } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    await member.post(`/api/foyers/${foyer.id}/invitations`).send({ email: "x@example.com" }).expect(403);
    await member.get(`/api/foyers/${foyer.id}/invitations`).expect(403);

    const adminUserId = (await member.get(`/api/foyers/${foyer.id}/members`).expect(200)).body.find(
      (m: { email: string }) => m.email === "admin@example.com"
    ).userId;
    await member.delete(`/api/foyers/${foyer.id}/members/${adminUserId}`).expect(403);
    await member
      .patch(`/api/foyers/${foyer.id}/members/${adminUserId}/role`)
      .send({ role: "admin" })
      .expect(403);

    // The first invitation was already consumed by accepting it above, so it
    // is no longer "pending" — reinvite to get a fresh cancelable one.
    const { invitationId: secondInvitationId } = await inviteAndGetToken(admin, foyer.id, "third@example.com");
    await member.delete(`/api/foyers/${foyer.id}/invitations/${secondInvitationId}`).expect(403);
    // sanity: the original invitation id is also inaccessible to the non-admin
    await member.delete(`/api/foyers/${foyer.id}/invitations/${invitationId}`).expect(403);
  });
});
