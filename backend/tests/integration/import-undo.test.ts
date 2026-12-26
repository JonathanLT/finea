import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 3: undo an import that turned out to be wrong", () => {
  beforeEach(resetDb);

  it("lets any admin — not only the one who ran it — undo a batch, leaving other data untouched", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const { token } = await inviteAndGetToken(admin, foyer.id, "admin2@example.com");
    const admin2 = request.agent(app);
    await signInWithGoogle(admin2, "admin2@example.com", token);
    const adminUserId = (await admin.get(`/api/foyers/${foyer.id}/members`).expect(200)).body.find(
      (m: { email: string }) => m.email === "admin2@example.com"
    ).userId;
    await admin.patch(`/api/foyers/${foyer.id}/members/${adminUserId}/role`).send({ role: "admin" }).expect(200);

    const untouched = await admin
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "expense", category: "transport", amountCents: 500, date: "2026-12-01" })
      .expect(201);

    const csv = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");
    const batch = await admin
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv })
      .expect(201);

    await admin2.delete(`/api/foyers/${foyer.id}/imports/${batch.body.id}`).expect(204);

    const list = await admin.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
    expect(list.body).toEqual([expect.objectContaining({ id: untouched.body.id })]);

    const detail = await admin.get(`/api/foyers/${foyer.id}/imports/${batch.body.id}`).expect(200);
    expect(detail.body.undoneAt).not.toBeNull();
  });

  it("rejects a non-admin member from undoing an import", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const csv = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");
    const batch = await admin
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv })
      .expect(201);

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    await member.delete(`/api/foyers/${foyer.id}/imports/${batch.body.id}`).expect(403);
  });
});
