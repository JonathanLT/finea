import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

const CSV = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,alimentation,Courses"].join("\n");

describe("User Story 1: only an admin may confirm an import", () => {
  beforeEach(resetDb);

  it("rejects a non-admin member from confirming an import into their own foyer", async () => {
    const admin = request.agent(app);
    await signInWithGoogle(admin, "admin@example.com");
    const foyer = await createFoyerAs(admin, "Dupont");

    const { token } = await inviteAndGetToken(admin, foyer.id, "member@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "member@example.com", token);

    await member
      .post(`/api/foyers/${foyer.id}/imports/confirm`)
      .send({ fileName: "a.csv", csv: CSV })
      .expect(403);
  });
});
