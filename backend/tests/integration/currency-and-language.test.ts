import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Foyer currency (021) and member language (020)", () => {
  beforeEach(resetDb);

  it("defaults to euros, and lets an admin alone choose another currency without converting", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "a@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    expect(foyer).toMatchObject({ currency: "EUR" });
    await admin
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 12345, date: "2026-12-01" })
      .expect(201);

    const res = await admin.patch(`/api/foyers/${foyer.id}`).send({ currency: "CHF" }).expect(200);
    expect(res.body).toMatchObject({ name: "Dupont", currency: "CHF" });
    const { body: foyers } = await admin.get("/api/foyers").expect(200);
    expect(foyers[0].currency).toBe("CHF");
    const { body: dashboard } = await admin.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(dashboard.currentBalanceCents).toBe(12345);

    const { token } = await inviteAndGetToken(admin, foyer.id, "b@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "b@example.com", token);
    await member.patch(`/api/foyers/${foyer.id}`).send({ currency: "USD" }).expect(403);
  });

  it("refuses an unknown currency, and one divided into thousandths", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    for (const currency of ["XXY", "eur", "TND"]) {
      await agent.post("/api/foyers").send({ name: "Dupont", currency }).expect(400);
    }
    await agent.post("/api/foyers").send({ name: "Dupont", currency: "XOF" }).expect(201);
    await agent.post("/api/foyers").send({ name: "   " }).expect(400);
  });

  it("adds up amounts beyond 32 bits, common in a currency such as the CFA franc", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const { id } = await createFoyerAs(agent, "Dupont");
    for (let i = 0; i < 2; i++) {
      await agent
        .post(`/api/foyers/${id}/transactions`)
        .send({
          type: "income",
          category: "salaire",
          amountCents: 2_000_000_000,
          date: "2026-12-01"
        })
        .expect(201);
    }
    const { body } = await agent.get(`/api/foyers/${id}/dashboard`).expect(200);
    expect(body.currentBalanceCents).toBe(4_000_000_000);
  });

  it("remembers the member's language, and answers in the one requested", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const { body: me } = await agent.get("/api/auth/me").expect(200);
    expect(me).toMatchObject({ language: null, notifyAlerts: false });
    const { body: changed } = await agent
      .patch("/api/auth/me")
      .send({ language: "en" })
      .expect(200);
    expect(changed.language).toBe("en");
    await agent.patch("/api/auth/me").send({ language: "xx" }).expect(400);

    const refused = await request(app).get("/api/foyers").set("Accept-Language", "en-US,en;q=0.9");
    expect(refused.status).toBe(401);
    expect(refused.body.message).toBe("Please sign in to continue.");
    const unknown = await request(app).get("/api/foyers").set("Accept-Language", "ja");
    expect(unknown.body.message).toBe("Veuillez vous connecter pour continuer.");
  });
});
