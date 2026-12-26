import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb } from "../helpers.js";

const app = createApp();
const post = (body: string) =>
  request(app).post("/api/foyers").set("Content-Type", "application/json").send(body);

describe("a body the server cannot read", () => {
  beforeEach(resetDb);

  it("is refused as the caller's error, without raising a signalement", async () => {
    const malformed = await post('{"name":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Cette requête n'a pas pu être lue.");

    const oversized = await post(JSON.stringify({ name: "x".repeat(200_000) }));
    expect(oversized.status).toBe(413);
    expect(oversized.body.message).toBe("Ce fichier est trop volumineux.");

    expect(await prisma.signalement.count()).toBe(0);
  });
});
