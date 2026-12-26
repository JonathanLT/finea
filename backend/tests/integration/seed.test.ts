import { afterAll, beforeEach, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb } from "../helpers.js";

const app = createApp();

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

/** Signs in as a seeded demo account by its fixed googleId (prisma/seed.ts), not by email. */
async function signInAsDemo(googleId: string, email: string) {
  const agent = request.agent(app);
  const start = await agent.get("/api/auth/google");
  const state = new URL(start.headers.location).searchParams.get("state")!;
  const code = encodeURIComponent(JSON.stringify({ googleId, email }));
  await agent.get(`/api/auth/google/callback?code=${code}&state=${state}`);
  return agent;
}

it("seeds a demo foyer with data on every screen, then opens it to a given account", async () => {
  await import("../../prisma/seed.js");

  for (const [googleId, email, myRole] of [
    ["demo-admin", "admin@localhost", "admin"],
    ["demo-demo", "demo@localhost", "member"]
  ]) {
    const agent = await signInAsDemo(googleId, email);
    const { body: foyers } = await agent.get("/api/foyers").expect(200);
    expect(foyers).toMatchObject([{ name: "Famille Martin", currency: "EUR", myRole }]);

    const get = async (path: string) =>
      (await agent.get(`/api/foyers/${foyers[0].id}/${path}`).expect(200)).body;
    expect((await get("dashboard")).currentBalanceCents).toBeGreaterThan(0);
    expect((await get("transactions")).length).toBeGreaterThan(200);
    expect(await get("recurring-rules")).toHaveLength(16);
    expect(await get("recurring-rules/suggestions")).toMatchObject([{ note: "Musique en ligne" }]);
    const goals: { achieved: boolean; overdue: boolean }[] = await get("savings-goals");
    expect(goals.map((g) => [g.achieved, g.overdue])).toEqual([
      [false, false],
      [false, false],
      [true, false],
      [false, true]
    ]);
    const budgets: { budgetCents: number | null }[] = await get("budgets");
    expect(budgets.filter((b) => b.budgetCents !== null)).toHaveLength(4);
  }

  const argv = process.argv;
  process.argv = ["node", "open-demo.ts", "me@example.com"];
  try {
    await import("../../prisma/open-demo.js");
  } finally {
    process.argv = argv;
  }
  const agent = await signInAsDemo("my-google-id", "me@example.com");
  const { body: foyers } = await agent.get("/api/foyers").expect(200);
  expect(foyers).toMatchObject([{ name: "Famille Martin", myRole: "admin" }]);
});
