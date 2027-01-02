import request, { type Agent } from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { emailSender } from "../../src/lib/emailSender.js";
import { prisma } from "../../src/lib/prisma.js";
import { forgetOldSends } from "../../src/modules/invitations/invitation-limits.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const send = vi.mocked(emailSender.send);
const HOUR = 3_600_000;

async function admin(email: string) {
  const agent = request.agent(app);
  await signInWithGoogle(agent, email);
  return { agent, foyer: await createFoyerAs(agent, "Dupont") };
}
const invite = (agent: Agent, foyerId: string, email: string) =>
  agent.post(`/api/foyers/${foyerId}/invitations`).send({ email });

describe("Limits on invitations (045)", () => {
  beforeEach(async () => {
    await resetDb();
    send.mockReset().mockResolvedValue(undefined);
  });

  it("sends 10 a day for a member, over all their households, and says when to try again", async () => {
    const { agent, foyer } = await admin("a@example.com");
    const other = await createFoyerAs(agent, "Vacances");
    for (let i = 0; i < 5; i++) await invite(agent, foyer.id, `x${i}@example.com`).expect(201);
    vi.setSystemTime(new Date(Date.now() + 2 * HOUR));
    for (let i = 5; i < 10; i++) await invite(agent, other.id, `x${i}@example.com`).expect(201);

    const refused = await invite(agent, foyer.id, "x10@example.com").expect(429);
    expect(refused.body.message).toMatch(/dans 22 heures/);
    // The frontend would otherwise wait and send again.
    expect(refused.headers["retry-after"]).toBeUndefined();
    expect(send).toHaveBeenCalledTimes(10);
    expect(await prisma.invitation.count()).toBe(10);
    expect(await prisma.activityEntry.count({ where: { action: "invited" } })).toBe(10);

    // Another member is not concerned.
    const second = await admin("b@example.com");
    await invite(second.agent, second.foyer.id, "x10@example.com").expect(201);

    // Neither a cancelled invitation nor a deleted household gives a send back.
    const { id } = await prisma.invitation.findFirstOrThrow({ where: { foyerId: foyer.id } });
    await agent.delete(`/api/foyers/${foyer.id}/invitations/${id}`).expect(204);
    await agent.delete(`/api/foyers/${other.id}`).expect(204);
    await invite(agent, foyer.id, "x11@example.com").expect(429);

    vi.setSystemTime(new Date(Date.now() + 22 * HOUR));
    await invite(agent, foyer.id, "x11@example.com").expect(201);
  });

  it("sends 3 a day to an address, however it is written and whoever invites", async () => {
    const a = await admin("a@example.com");
    const b = await admin("b@example.com");
    await invite(a.agent, a.foyer.id, "guest@example.com").expect(201);
    await invite(a.agent, a.foyer.id, "guest@example.com").expect(201);
    await invite(b.agent, b.foyer.id, "Guest@Example.com").expect(201);
    const before = await prisma.invitation.findMany({ orderBy: { id: "asc" } });

    const refused = await invite(a.agent, a.foyer.id, "guest@example.com").expect(429);
    expect(refused.body.message).toMatch(/dans 24 heures/);
    // The link already sent still works.
    expect(await prisma.invitation.findMany({ orderBy: { id: "asc" } })).toEqual(before);
    await invite(a.agent, a.foyer.id, "someone@example.com").expect(201);
  });

  it("does not count an email that could not leave", async () => {
    const { agent, foyer } = await admin("a@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValue(new Error("down"));
    for (let i = 0; i < 4; i++) await invite(agent, foyer.id, "guest@example.com").expect(502);
    send.mockReset().mockResolvedValue(undefined);
    await invite(agent, foyer.id, "guest@example.com").expect(201);
    expect(await prisma.invitationSend.count()).toBe(1);
  });

  it("does not let two requests at once share the last one", async () => {
    const { agent, foyer } = await admin("a@example.com");
    for (let i = 0; i < 9; i++) await invite(agent, foyer.id, `x${i}@example.com`).expect(201);
    const both = await Promise.all(
      ["y@example.com", "z@example.com"].map((email) => invite(agent, foyer.id, email))
    );
    expect(both.map(({ status }) => status).sort()).toEqual([201, 429]);
  });

  it("forgets who invited whom once the day is over", async () => {
    const { agent, foyer } = await admin("a@example.com");
    await invite(agent, foyer.id, "x@example.com").expect(201);
    vi.setSystemTime(new Date(Date.now() + 23 * HOUR));
    await forgetOldSends();
    expect(await prisma.invitationSend.count()).toBe(1);
    vi.setSystemTime(new Date(Date.now() + HOUR + 1000));
    await forgetOldSends();
    expect(await prisma.invitationSend.count()).toBe(0);
  });
});
