import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("GET /api/foyers/:foyerId/recurring-rules", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app).get("/api/foyers/00000000-0000-0000-0000-000000000000/recurring-rules").expect(401);
  });

  it("lists every rule defined for the foyer", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    const res = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(res.body).toHaveLength(1);
  });
});
