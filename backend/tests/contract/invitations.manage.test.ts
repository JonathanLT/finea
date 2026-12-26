import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { emailSender } from "../../src/lib/emailSender.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("POST/DELETE /api/foyers/:foyerId/invitations(/:id)", () => {
  beforeEach(resetDb);

  it("creates an invitation and lets the admin cancel it", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const createRes = await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "invitee@example.com" })
      .expect(201);
    expect(createRes.body).toMatchObject({ email: "invitee@example.com", status: "pending" });

    const list = () => admin.get(`/api/foyers/${foyer.id}/invitations`).expect(200);
    expect((await list()).body).toEqual([
      { id: createRes.body.id, email: "invitee@example.com", expiresAt: expect.any(String) }
    ]);

    await admin
      .delete(`/api/foyers/${foyer.id}/invitations/${createRes.body.id}`)
      .expect(204);
    expect((await list()).body).toEqual([]);
  });

  it("names the person who invites by their email, and lets the invited person answer them", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "invitee@example.com" })
      .expect(201);
    expect(emailSender.send).toHaveBeenLastCalledWith(
      "invitee@example.com",
      expect.objectContaining({
        subject: "admin@example.com vous invite à participer au foyer Dupont",
        replyTo: "admin@example.com"
      })
    );
  });

  it("keeps the invitation, to be sent again, when its email could not leave", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    vi.mocked(emailSender.send).mockRejectedValueOnce(new Error("SMTP down"));
    const res = await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "invitee@example.com" })
      .expect(502);
    expect(res.body.message).toBe(
      "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes."
    );

    const { body } = await admin.get(`/api/foyers/${foyer.id}/invitations`).expect(200);
    expect(body).toEqual([expect.objectContaining({ email: "invitee@example.com" })]);
  });

  it("rejects inviting an email that already belongs to the foyer", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin2@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "admin2@example.com" })
      .expect(409);
  });

  it("refreshes rather than duplicates a pending invitation for the same email", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin3@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const first = await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "invitee2@example.com" })
      .expect(201);
    const second = await admin
      .post(`/api/foyers/${foyer.id}/invitations`)
      .send({ email: "invitee2@example.com" })
      .expect(201);
    expect(second.body.id).toBe(first.body.id);
  });
});
