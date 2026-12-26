import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { goalEntryFieldsSchema, goalFieldsSchema } from "../../src/modules/savings-goals/savings-goals.validation.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: no product-imposed savings ceiling (FR-001, FR-002, research.md #1)", () => {
  it("accepts a targetAmountCents at the shared numeric ceiling, with no lower product cap", () => {
    const result = goalFieldsSchema.safeParse({
      name: "Vacances",
      targetAmountCents: 2_147_483_647
    });
    expect(result.success).toBe(true);
  });

  it("accepts a contribution amountCents at the same shared ceiling", () => {
    const result = goalEntryFieldsSchema.safeParse({
      type: "contribution",
      amountCents: 2_147_483_647,
      date: new Date("2026-12-23")
    });
    expect(result.success).toBe(true);
  });

  describe("contributing past an already-achieved goal", () => {
    beforeEach(resetDb);

    it("accepts a very high target and keeps accepting contributions past it, with no blocking error", async () => {
      const agent = request.agent(app);
      await signInWithGoogle(agent, "a@example.com");
      const foyer = await createFoyerAs(agent, "Dupont");

      const goal = await agent
        .post(`/api/foyers/${foyer.id}/savings-goals`)
        .send({ name: "Retraite", targetAmountCents: 2_100_000_000 })
        .expect(201);

      const achieved = await agent
        .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
        .send({ type: "contribution", amountCents: 2_100_000_000, date: "2026-12-20", version: 1 })
        .expect(201);
      expect(achieved.body.achieved).toBe(true);

      const further = await agent
        .post(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/entries`)
        .send({ type: "contribution", amountCents: 10000, date: "2026-12-21", version: 2 })
        .expect(201);
      expect(further.body.savedAmountCents).toBe(2_100_010_000);
    });
  });
});
