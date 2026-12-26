import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: expired invitations are rejected", () => {
  beforeEach(resetDb);

  it("rejects accepting an invitation past its expiry", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token, invitationId } = await inviteAndGetToken(admin, foyer.id, "late@example.com");

    await prisma.invitation.update({
      where: { id: invitationId },
      data: { expiresAt: new Date(Date.now() - 1000) }
    });

    await request(app).get(`/api/invitations/${token}`).expect(410);

    const late = request.agent(app);
    const start = await late.get(`/api/auth/google?invitation=${token}`);
    const state = new URL(start.headers.location).searchParams.get("state")!;
    const code = encodeURIComponent(
      JSON.stringify({ googleId: "g-late", email: "late@example.com" })
    );
    const callback = await late.get(`/api/auth/google/callback?code=${code}&state=${state}`);
    expect(callback.headers.location).toBe(
      `http://localhost:5173/invitations/${token}?error=invalid`
    );
  });
});
