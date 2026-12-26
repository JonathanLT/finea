import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: leave and delete", () => {
  beforeEach(resetDb);

  it("a non-admin leaving does not affect their other foyers", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyerA = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyerA.id, "dual@example.com");

    const member = request.agent(app);
    await signInWithGoogle(member, "dual@example.com", token);
    const foyerB = await createFoyerAs(member, "Perso");

    await member.delete(`/api/foyers/${foyerA.id}/members/me`).expect(204);

    const foyers = await member.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual([expect.objectContaining({ id: foyerB.id })]);
  });

  it("a sole admin can delete their foyer, removing it for everyone", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "solo-admin@example.com");
    const foyer = await createFoyerAs(admin, "Solo");

    await admin.delete(`/api/foyers/${foyer.id}`).expect(204);
    await admin.get(`/api/foyers/${foyer.id}/members`).expect(403);
  });
});
