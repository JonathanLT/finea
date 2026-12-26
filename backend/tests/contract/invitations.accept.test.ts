import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET /api/invitations/:token, POST /api/invitations/:token/accept", () => {
  beforeEach(resetDb);

  it("previews a pending invitation without requiring auth", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "invitee@example.com");

    const res = await request(app).get(`/api/invitations/${token}`).expect(200);
    expect(res.body).toEqual({
      foyerName: "Dupont",
      invitedEmail: "invitee@example.com",
      status: "pending"
    });
  });

  it("404s for an unknown token", async () => {
    await request(app).get("/api/invitations/not-a-real-token").expect(404);
  });

  it("401s when accepting without a session", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin2@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "invitee2@example.com");

    await request(app).post(`/api/invitations/${token}/accept`).expect(401);
  });

  it("409s instead of crashing when the authenticated caller already belongs to the foyer", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin3@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "someone-else@example.com");

    await admin.post(`/api/invitations/${token}/accept`).expect(409);
  });

  it("accepts via Google when the signed-out person's email matches the invitation", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin4@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "newcomer@example.com");

    const newcomer = request.agent(app);
    await signInWithGoogle(newcomer, "newcomer@example.com", token);

    const foyers = await newcomer.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual([expect.objectContaining({ id: foyer.id, myRole: "member" })]);
  });

  it("lets the invited person sign in on a device where whoever invited them already is", async () => {
    const shared = request.agent(app);
    await signInWithGoogle(shared, "admin6@example.com");
    const foyer = await createFoyerAs(shared, "Dupont");
    const { token } = await inviteAndGetToken(shared, foyer.id, "partner@example.com");

    const me = await signInWithGoogle(shared, "partner@example.com", token);

    expect(me.email).toBe("partner@example.com");
    const foyers = await shared.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual([expect.objectContaining({ id: foyer.id, myRole: "member" })]);
  });

  it("redirects with email_mismatch when the signed-out person's Google email doesn't match", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin5@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "invitee5@example.com");

    const outsider = request.agent(app);
    const start = await outsider.get(`/api/auth/google?invitation=${token}`);
    const state = new URL(start.headers.location).searchParams.get("state")!;
    const code = encodeURIComponent(
      JSON.stringify({ googleId: "g-wrong", email: "wrong@example.com" })
    );
    const callback = await outsider.get(`/api/auth/google/callback?code=${code}&state=${state}`);

    expect(callback.headers.location).toBe(
      `http://localhost:5173/invitations/${token}?error=email_mismatch`
    );
    // No session was ever established: the failed attempt changed nothing.
    await outsider.get("/api/foyers").expect(401);
  });
});
