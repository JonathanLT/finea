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

  it("refuses a sixth household to administer, even when two are asked for at once (045)", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "new-user@example.com");
    const create = () => agent.post("/api/foyers").send({ name: "Dupont" });
    for (let i = 0; i < 4; i++) await create().expect(201);
    const both = await Promise.all([create(), create()]);
    expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
    await agent.delete(`/api/foyers/${(await agent.get("/api/foyers")).body[0].id}`).expect(204);
    await create().expect(201);
  });
});
