import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { isInvitationOnly } from "../../src/modules/auth/sign-up.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

/** Where Google's answer leads. */
async function signIn(email: string, invitation?: string) {
  const agent = request.agent(app);
  const start = await agent.get("/api/auth/google").query(invitation ? { invitation } : {});
  const state = new URL(start.headers.location).searchParams.get("state")!;
  const code = encodeURIComponent(JSON.stringify({ googleId: `g-${email}`, email }));
  const back = await agent.get(`/api/auth/google/callback?code=${code}&state=${state}`);
  return back.headers.location as string;
}
const accounts = () => prisma.user.count();

describe("Who may open an account (045)", () => {
  beforeEach(resetDb);
  afterEach(() => vi.unstubAllEnvs());

  it("refuses a stranger, keeps nothing about them, and lets the listed ones in", async () => {
    vi.stubEnv("SIGNUP_EMAILS", " Alice@Example.com , bob@example.com");
    expect(await signIn("stranger@example.com")).toContain("/auth?error=invitation_only");
    expect(await accounts()).toBe(0);
    expect(await signIn("alice@example.com")).not.toContain("error");
    expect(await signIn("BOB@example.com")).not.toContain("error");
    expect(await accounts()).toBe(2);
  });

  it("lets an existing account in, listed or not", async () => {
    await signIn("old@example.com");
    // One from before Google sign-in, to link.
    await prisma.user.create({ data: { email: "older@example.com" } });
    vi.stubEnv("SIGNUP_EMAILS", "someone@example.com");
    expect(await signIn("old@example.com")).not.toContain("error");
    expect(await signIn("older@example.com")).not.toContain("error");
  });

  it("lets an invited person in through their link only, as long as it is valid", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "guest@example.com");
    const late = await inviteAndGetToken(admin, foyer.id, "late@example.com");
    vi.stubEnv("SIGNUP_EMAILS", "admin@example.com");

    // The same answer as a stranger: it does not tell that an invitation is waiting.
    expect(await signIn("guest@example.com")).toContain("/auth?error=invitation_only");
    expect(await signIn("guest@example.com", token)).toContain(`/foyers/${foyer.id}/members`);

    await admin.delete(`/api/foyers/${foyer.id}/invitations/${late.invitationId}`).expect(204);
    expect(await signIn("late@example.com", late.token)).toContain("error=invalid");
    expect(await accounts()).toBe(2);
  });

  it("is by invitation online without the setting, and open in development", async () => {
    vi.stubEnv("SIGNUP_EMAILS", "");
    expect(isInvitationOnly()).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(isInvitationOnly()).toBe(true);
    expect(await signIn("stranger@example.com")).toContain("invitation_only");
    vi.stubEnv("SIGNUP_EMAILS", "*");
    expect(isInvitationOnly()).toBe(false);
    expect(await signIn("stranger@example.com")).not.toContain("error");
  });
});
