import request, { type Agent } from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const MB = 1024 * 1024;
const pdf = (megabytes: number) =>
  Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(megabytes * MB - 9)]);

async function member(email: string) {
  const agent = request.agent(app);
  await signInWithGoogle(agent, email);
  const { id } = await createFoyerAs(agent, "Dupont");
  const receipts = [];
  for (let i = 0; i < 3; i++) {
    const tx = await agent
      .post(`/api/foyers/${id}/transactions`)
      .send({ type: "expense", category: "sante", amountCents: 2500, date: "2026-12-10" })
      .expect(201);
    receipts.push(`/api/foyers/${id}/transactions/${tx.body.id}/receipt`);
  }
  return { agent, foyerId: id, receipts };
}
const attach = (agent: Agent, path: string, megabytes: number) =>
  agent
    .put(path)
    .query({ name: "a.pdf" })
    .set("Content-Type", "application/pdf")
    .send(pdf(megabytes));

describe("Room for receipts (045)", () => {
  beforeEach(async () => {
    await resetDb();
    vi.stubEnv("RECEIPTS_FOYER_MB", "5");
    vi.stubEnv("RECEIPTS_TOTAL_MB", "8");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses what goes over the household's, and only counts the difference of a replacement", async () => {
    const { agent, foyerId, receipts } = await member("a@example.com");
    const used = async () =>
      (await agent.get(`/api/foyers/${foyerId}/receipts/usage`).expect(200)).body;
    await attach(agent, receipts[0], 4).expect(204);
    const refused = await attach(agent, receipts[1], 2).expect(409);
    expect(refused.body.message).toMatch(/votre foyer prennent toute la place/);
    expect(await used()).toEqual({ usedBytes: 4 * MB, limitBytes: 5 * MB });
    await attach(agent, receipts[0], 5).expect(204);
    // The one in place survives a refusal.
    await attach(agent, receipts[0], 6).expect(409);
    expect(await used()).toEqual({ usedBytes: 5 * MB, limitBytes: 5 * MB });
    expect(await prisma.signalement.count()).toBe(0);

    // Already over once the limit goes down: nothing is erased.
    vi.stubEnv("RECEIPTS_FOYER_MB", "1");
    await agent.get(receipts[0]).expect(200);
    await agent.delete(receipts[0]).expect(204);
    await attach(agent, receipts[1], 1).expect(204);
  });

  it("refuses what goes over the installation's, and tells whoever runs it", async () => {
    const a = await member("a@example.com");
    const b = await member("b@example.com");
    await attach(a.agent, a.receipts[0], 5).expect(204);
    const refused = await attach(b.agent, b.receipts[0], 4).expect(409);
    expect(refused.body.message).toMatch(/gère le serveur/);
    expect(await prisma.signalement.findMany()).toMatchObject([{ operation: "receipts.full" }]);
    await attach(b.agent, b.receipts[0], 3).expect(204);
  });

  it("does not let two files at once take the same room", async () => {
    const { agent, receipts } = await member("a@example.com");
    const both = await Promise.all([attach(agent, receipts[0], 3), attach(agent, receipts[1], 3)]);
    expect(both.map(({ status }) => status).sort()).toEqual([204, 409]);
  });

  it("does not show a household's usage to anyone else", async () => {
    const a = await member("a@example.com");
    const b = await member("b@example.com");
    await b.agent.get(`/api/foyers/${a.foyerId}/receipts/usage`).expect(403);
    await request(app).get(`/api/foyers/${a.foyerId}/receipts/usage`).expect(401);
  });
});
