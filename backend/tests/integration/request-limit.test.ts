import request, { type Agent } from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

/** Until the first refusal, at most `count`. */
async function useUp(agent: Agent, count: number) {
  for (let i = 0; i < count; i += 50) {
    const answers = await Promise.all(
      Array.from({ length: 50 }, () => agent.get("/api/invitations/none"))
    );
    if (answers.some(({ status }) => status === 429)) return i;
  }
  return count;
}

describe("Limit on requests (045)", () => {
  beforeEach(resetDb);

  it("stops an account after 600 a minute, not its neighbours, nor the monitoring", async () => {
    const [a, b] = [request.agent(app), request.agent(app)];
    await signInWithGoogle(a, "a@example.com");
    await signInWithGoogle(b, "b@example.com");
    expect(await useUp(a, 650)).toBeGreaterThanOrEqual(550);

    const refused = await a.get("/api/auth/me").expect(429);
    expect(refused.body.message).toMatch(/trop de demandes/);
    const seconds = Number(refused.headers["retry-after"]);
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(60);
    // From the same address.
    await b.get("/api/auth/me").expect(200);
    await request(app).get("/api/health").expect(200);

    vi.setSystemTime(new Date(Date.now() + 61_000));
    await a.get("/api/auth/me").expect(200);
  });

  it("stops visitors by address, without stopping the members behind it", async () => {
    const member = request.agent(app);
    await signInWithGoogle(member, "a@example.com");
    await useUp(request.agent(app), 650);
    await request(app).get("/api/invitations/none").expect(429);
    await member.get("/api/auth/me").expect(200);
  });

  it("reads a large body for a member of the household only", async () => {
    const [a, b] = [request.agent(app), request.agent(app)];
    await signInWithGoogle(a, "a@example.com");
    await signInWithGoogle(b, "b@example.com");
    const foyer = await createFoyerAs(a, "Dupont");
    // Not JSON: whoever reads it answers 400.
    const post = (agent: Agent | ReturnType<typeof request>) =>
      agent
        .post(`/api/foyers/${foyer.id}/imports/preview`)
        .set("Content-Type", "application/json")
        .send("x".repeat(200_000));
    await post(request(app)).expect(401);
    await post(b).expect(403);
    await post(a).expect(400);
  });
});
