import type { Agent } from "supertest";
import { vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { emailSender } from "../src/lib/emailSender.js";

export async function resetDb() {
  const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (!name.endsWith("_test")) throw new Error(`Refusing to wipe "${name}": not a test database`);

  await prisma.signalement.deleteMany();
  await prisma.goalEntry.deleteMany();
  // defaultSavingsGoalId is onDelete: Restrict — clear it before the goals it may point to go.
  await prisma.foyer.updateMany({ data: { defaultSavingsGoalId: null } });
  await prisma.savingsGoal.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.recurringRule.deleteMany();
  await prisma.importBatch.deleteMany();
  await prisma.activityEntry.deleteMany();
  await prisma.categoryBudget.deleteMany();
  await prisma.sentNotification.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.invitationSend.deleteMany();
  await prisma.foyerMembership.deleteMany();
  await prisma.foyer.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Drives the Authorization Code redirect dance against the mocked
 * ../src/lib/googleAuth.js (tests/setup.ts): starts it, reads the CSRF `state` back off the
 * redirect, then "returns from Google" with a fabricated code the mock decodes as-is. Ends
 * by fetching the resulting profile off /api/auth/me, so every existing call site that does
 * `const user = await signUp(agent, email)` keeps working unchanged.
 */
export async function signInWithGoogle(agent: Agent, email: string, invitationToken?: string) {
  const startPath = invitationToken
    ? `/api/auth/google?invitation=${encodeURIComponent(invitationToken)}`
    : "/api/auth/google";
  const start = await agent.get(startPath);
  const state = new URL(start.headers.location).searchParams.get("state")!;
  const code = encodeURIComponent(JSON.stringify({ googleId: `g-${email}`, email }));
  await agent.get(`/api/auth/google/callback?code=${code}&state=${state}`);
  const me = await agent.get("/api/auth/me");
  return me.body as { id: string; email: string };
}

export async function createFoyerAs(agent: Agent, name: string) {
  const res = await agent.post("/api/foyers").send({ name });
  return res.body as { id: string; name: string; myRole: string };
}

/**
 * Invites `email` to `foyerId` via the admin agent, then extracts the raw
 * invitation token from the (mocked) outgoing email's accept URL — the only
 * place the raw token ever appears outside the database (which stores only
 * its hash).
 */
export async function inviteAndGetToken(adminAgent: Agent, foyerId: string, email: string) {
  const sendMock = vi.mocked(emailSender.send);
  sendMock.mockClear();

  const res = await adminAgent
    .post(`/api/foyers/${foyerId}/invitations`)
    .send({ email })
    .expect(201);
  const token = sendMock.mock.calls[0][1].action.url.split("/invitations/")[1];
  return { invitationId: res.body.id as string, token };
}
