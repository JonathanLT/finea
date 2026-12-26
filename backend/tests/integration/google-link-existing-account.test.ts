import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: a pre-existing password-era account stays reachable via Google", () => {
  beforeEach(resetDb);

  it("links the first matching Google sign-in to the existing account and its household", async () => {
    const email = "julie@example.com";
    const user = await prisma.user.create({
      data: { email, passwordHash: "$2b$12$not-a-real-hash", firstName: "Julie" }
    });
    const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
    await prisma.foyerMembership.create({
      data: { userId: user.id, foyerId: foyer.id, role: "admin" }
    });

    const agent = request.agent(app);
    const signedIn = await signInWithGoogle(agent, email);
    expect(signedIn.id).toBe(user.id);

    const linked = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(linked.googleId).toBe(`g-${email}`);

    const foyers = await agent.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual([expect.objectContaining({ id: foyer.id, myRole: "admin" })]);

    for (const route of ["signup", "login", "forgot-password", "reset-password"]) {
      await request(app).post(`/api/auth/${route}`).expect(404);
    }

    await request(app).post("/api/invitations/does-not-matter/accept").expect(401);
  });
});
