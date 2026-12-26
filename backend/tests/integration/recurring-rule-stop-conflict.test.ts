import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 4: stale version is a conflict on deactivate/reactivate/delete (FR-013)", () => {
  beforeEach(resetDb);

  it("rejects a deactivate using a stale version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "autre", amountCents: 1000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ note: "corrected", version: created.body.version })
      .expect(200);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}/active`)
      .send({ active: false, version: created.body.version })
      .expect(409);
  });

  it("rejects a delete using a stale version", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");
    const created = await agent
      .post(`/api/foyers/${foyer.id}/recurring-rules`)
      .send({ type: "expense", category: "autre", amountCents: 1000, frequency: "monthly", startDate: "2026-09-01" })
      .expect(201);

    await agent
      .patch(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}`)
      .send({ note: "corrected", version: created.body.version })
      .expect(200);

    await agent
      .delete(`/api/foyers/${foyer.id}/recurring-rules/${created.body.id}?version=${created.body.version}`)
      .expect(409);
  });
});
