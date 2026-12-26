import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 1: create a foyer", () => {
  beforeEach(resetDb);

  it("a new user creating a foyer becomes its sole member and admin", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "new-user@example.com");

    const foyer = await agent.post("/api/foyers").send({ name: "Dupont" }).expect(201);

    const members = await agent.get(`/api/foyers/${foyer.body.id}/members`).expect(200);
    expect(members.body).toHaveLength(1);
    expect(members.body[0]).toMatchObject({ email: "new-user@example.com", role: "admin" });
  });
});
