import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { findOrLinkOrCreateGoogleUser } from "../../src/modules/auth/auth.service.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const email = "julie@example.com";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("/api/auth/me", () => {
  it("returns the names and the photo given by Google, never a password hash", async () => {
    const agent = request.agent(app);
    const start = await agent.get("/api/auth/google");
    const state = new URL(start.headers.location).searchParams.get("state")!;
    const code = encodeURIComponent(
      JSON.stringify({
        googleId: "g-julie",
        email,
        firstName: "Julie",
        lastName: "Dupont",
        pictureUrl: "https://lh3.googleusercontent.com/julie"
      })
    );
    await agent.get(`/api/auth/google/callback?code=${code}&state=${state}`);

    const res = await agent.get("/api/auth/me").expect(200);
    expect(res.body).toEqual({
      id: expect.any(String),
      email,
      firstName: "Julie",
      lastName: "Dupont",
      pictureUrl: "https://lh3.googleusercontent.com/julie",
      language: null,
      notifyUpcoming: false,
      notifyAlerts: false,
      notifyMonthly: false
    });
  });

  it("takes the photo again at each sign-in, and shows it to the foyer", async () => {
    const agent = request.agent(app);
    const { id } = await signInWithGoogle(agent, email);
    const foyer = await createFoyerAs(agent, "Dupont");
    const pictureUrl = "https://lh3.googleusercontent.com/new";
    await findOrLinkOrCreateGoogleUser({ googleId: `g-${email}`, email, pictureUrl });

    const members = await agent.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(members.body[0]).toMatchObject({ userId: id, pictureUrl });
  });

  it("lets an account created without names set them, and shows them to the foyer", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, email);
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent.patch("/api/auth/me").send({ firstName: "Julie", lastName: "Dupont" }).expect(200);

    const members = await agent.get(`/api/foyers/${foyer.id}/members`).expect(200);
    expect(members.body[0]).toMatchObject({ firstName: "Julie", lastName: "Dupont" });
  });

  it("rejects blank names and unauthenticated callers", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, email);
    await agent.patch("/api/auth/me").send({ firstName: "  ", lastName: "Dupont" }).expect(400);
    await request(app).get("/api/auth/me").expect(401);
    await request(app).patch("/api/auth/me").send({ firstName: "A", lastName: "B" }).expect(401);
  });
});

describe("PATCH /api/foyers/:foyerId", () => {
  it("lets an admin rename the foyer, and refuses members and outsiders", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, email);
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "marc@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "marc@example.com", token);
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "eve@example.com");

    await member.patch(`/api/foyers/${foyer.id}`).send({ name: "Pirate" }).expect(403);
    await outsider.patch(`/api/foyers/${foyer.id}`).send({ name: "Pirate" }).expect(403);
    await admin.patch(`/api/foyers/${foyer.id}`).send({ name: "" }).expect(400);

    const res = await admin
      .patch(`/api/foyers/${foyer.id}`)
      .send({ name: "Notre foyer" })
      .expect(200);
    expect(res.body).toEqual({
      id: foyer.id,
      name: "Notre foyer",
      categories: [],
      accounts: [],
      currency: "EUR",
      openingBalanceCents: 0,
      alertThresholdCents: 0,
      myRole: "admin"
    });
  });
});
