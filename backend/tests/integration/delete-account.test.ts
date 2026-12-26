import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Deleting one's account (025)", () => {
  let admin: ReturnType<typeof request.agent>;
  let member: ReturnType<typeof request.agent>;
  let shared: string;
  let alone: string;
  let memberId: string;

  const expense = (foyerId: string, note: string) =>
    member
      .post(`/api/foyers/${foyerId}/transactions`)
      .send({ type: "expense", category: "loisirs", amountCents: 1200, date: "2026-12-05", note })
      .expect(201);

  beforeEach(async () => {
    await resetDb();
    admin = request.agent(app);
    member = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    shared = (await createFoyerAs(admin, "Dupont")).id;
    const { token } = await inviteAndGetToken(admin, shared, "member@example.com");
    memberId = (await signInWithGoogle(member, "member@example.com", token)).id;
    await member
      .patch("/api/auth/me")
      .send({ firstName: "Camille", lastName: "Martin", notifyAlerts: true })
      .expect(200);
    await prisma.user.update({
      where: { id: memberId },
      data: { pictureUrl: "https://lh3.googleusercontent.com/camille" }
    });
    alone = (await createFoyerAs(member, "Perso")).id;
    await expense(shared, "Cinéma");
    await expense(alone, "Livre");
  });

  it("deletes the foyers of one, leaves the others with their figures, and forgets the person", async () => {
    const phone = request.agent(app);
    await signInWithGoogle(phone, "member@example.com");

    await member.delete("/api/auth/me").expect(204);

    await member.get("/api/auth/me").expect(401);
    await phone.get("/api/auth/me").expect(401);
    expect(await prisma.foyer.findMany({ select: { id: true } })).toEqual([{ id: shared }]);
    expect((await admin.get(`/api/foyers/${shared}/members`).expect(200)).body).toHaveLength(1);
    expect((await admin.get(`/api/foyers/${shared}/transactions`).expect(200)).body).toMatchObject([
      { note: "Cinéma", amountCents: 1200 }
    ]);
    const csv = (await admin.get(`/api/foyers/${shared}/exports/transactions`).expect(200)).text;
    expect(csv).toContain("Cinéma");
    expect(csv).not.toContain("Camille");

    const row = await prisma.user.findUniqueOrThrow({ where: { id: memberId } });
    expect(JSON.stringify(row)).not.toMatch(/member@example|Camille|Martin|googleusercontent/);
    expect(row).toMatchObject({ googleId: null, notifyAlerts: false });
    expect(await prisma.invitation.count({ where: { email: "member@example.com" } })).toBe(0);

    // The same person may come back, to an empty account.
    const back = await signInWithGoogle(request.agent(app), "member@example.com");
    expect(back.id).not.toBe(memberId);
  });

  it("refuses, and changes nothing, while a shared foyer would be left without an administrator", async () => {
    await admin.post("/api/foyers").send({ name: "Seul" }).expect(201);
    const refusal = await admin.delete("/api/auth/me").expect(409);
    expect(refusal.body.message).toContain("Dupont");
    expect((await admin.get("/api/foyers").expect(200)).body).toHaveLength(2);
  });
});
