import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET members, DELETE members/me, DELETE foyer", () => {
  beforeEach(resetDb);

  it("lists members with roles for any member", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const res = await admin.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({ email: "admin@example.com", role: "admin" })
    ]);
  });

  it("403s listing members for a non-member", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin2@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const stranger = request.agent(app);
    await signInWithGoogle(stranger, "stranger@example.com");
    await stranger.get(`/api/foyers/${foyer.id}/members`).expect(403);
  });

  it("lets a sole admin delete their foyer", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin3@example.com");
    const foyer = await createFoyerAs(admin, "Solo");

    await admin.delete(`/api/foyers/${foyer.id}`).expect(204);
    const foyers = await admin.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual([]);
  });
});
