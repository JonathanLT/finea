import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: foyer scoping (FR-010)", () => {
  beforeEach(resetDb);

  it("rejects a non-member from viewing the foyer's recurring rules", async () => {
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "outsider@example.com");
    const owner = request.agent(app);
    await signInWithGoogle(owner, "owner@example.com");
    const foyer = await createFoyerAs(owner, "Dupont");

    await outsider.get(`/api/foyers/${foyer.id}/recurring-rules`).expect(403);
  });
});
