import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

async function createRule(agent: ReturnType<typeof request.agent>, foyerId: string) {
  return agent
    .post(`/api/foyers/${foyerId}/recurring-rules`)
    .send({ type: "expense", category: "autre", amountCents: 1000, frequency: "monthly", startDate: "2026-09-01" })
    .expect(201);
}

describe("PATCH .../active and DELETE /api/foyers/:foyerId/recurring-rules/:ruleId", () => {
  beforeEach(resetDb);

  it("deactivates a rule", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await createRule(agent, foyer.id);

    const res = await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}/active`)
      .send({ active: false, version: created.body.version })
      .expect(200);

    expect(res.body).toMatchObject({ active: false });
  });

  it("deletes a rule", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await createRule(agent, foyer.id);

    await agent
      .delete(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}?version=${created.body.version}`)
      .expect(204);

    const listed = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(listed.body).toHaveLength(0);
  });
});
