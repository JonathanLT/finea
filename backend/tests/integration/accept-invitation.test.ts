import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: join a foyer via invitation", () => {
  beforeEach(resetDb);

  it("a person with no account accepts via Google and an account is created for them", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");
    const { token } = await inviteAndGetToken(admin, foyer.id, "newcomer@example.com");

    const newcomer = request.agent(app);
    const signedIn = await signInWithGoogle(newcomer, "newcomer@example.com", token);
    expect(signedIn.email).toBe("newcomer@example.com");

    // the session set during accept lets them act immediately
    const myFoyers = await newcomer.get("/api/foyers").expect(200);
    expect(myFoyers.body).toEqual([expect.objectContaining({ id: foyer.id, myRole: "member" })]);
  });

  it("a person already in other foyers keeps them after accepting a new one", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin2@example.com");
    const foyerA = await createFoyerAs(admin, "Dupont");

    const existing = request.agent(app);
    await signInWithGoogle(existing, "existing@example.com");
    const foyerB = await createFoyerAs(existing, "Perso");

    const { token } = await inviteAndGetToken(admin, foyerA.id, "existing@example.com");
    await existing.post(`/api/invitations/${token}/accept`).expect(200);

    const foyers = await existing.get("/api/foyers").expect(200);
    expect(foyers.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: foyerA.id, myRole: "member" }),
        expect.objectContaining({ id: foyerB.id, myRole: "admin" })
      ])
    );
    expect(foyers.body).toHaveLength(2);
  });
});
