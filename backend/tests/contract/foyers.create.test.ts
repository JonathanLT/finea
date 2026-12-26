import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("POST /api/foyers, GET /api/foyers", () => {
  beforeEach(resetDb);

  it("requires authentication", async () => {
    await request(app).post("/api/foyers").send({ name: "Dupont" }).expect(401);
    await request(app).get("/api/foyers").expect(401);
  });

  it("rejects a name outside 1-100 characters", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    await agent.post("/api/foyers").send({ name: "" }).expect(400);
    await agent.post("/api/foyers").send({ name: "x".repeat(101) }).expect(400);
  });

  it("creates a foyer and lists it for the creator", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "b@example.com");

    const createRes = await agent.post("/api/foyers").send({ name: "Dupont" }).expect(201);
    expect(createRes.body).toMatchObject({ name: "Dupont", myRole: "admin" });

    const listRes = await agent.get("/api/foyers").expect(200);
    expect(listRes.body).toEqual([
      expect.objectContaining({ id: createRes.body.id, name: "Dupont", myRole: "admin" })
    ]);
  });
});
