import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: view the foyer's recurring rules", () => {
  beforeEach(resetDb);

  it("triggers catch-up generation and shows a correct next-occurrence date while active, null once deactivated", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 85000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    const generated = await agent.get(`/api/foyers/${foyer.id}/transactions?category=logement`).expect(200);
    expect(generated.body).toHaveLength(4);

    const listed = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(listed.body[0].nextOccurrenceDate).toBe("2027-01-01");

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}/active`)
      .send({ active: false, version: created.body.version })
      .expect(200);

    const afterDeactivate = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(afterDeactivate.body[0]).toMatchObject({ active: false, nextOccurrenceDate: null });
  });

  it("shows the start date itself as the next occurrence for a rule that hasn't started yet", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "logement", amountCents: 30000, frequency: "monthly", startDate: "2026-12-28" })
      .expect(201);

    const listed = await agent.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(200);
    expect(listed.body[0].nextOccurrenceDate).toBe("2026-12-28");
  });
});
