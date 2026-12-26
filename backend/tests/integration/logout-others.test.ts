import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

beforeEach(resetDb);

it("ends the member's other sessions, not this one nor anyone else's", async () => {
  const [phone, laptop, someoneElse] = [request.agent(app), request.agent(app), request.agent(app)];
  await signInWithGoogle(phone, "a@example.com");
  await signInWithGoogle(laptop, "a@example.com");
  await signInWithGoogle(someoneElse, "b@example.com");

  await laptop.post("/api/auth/logout-others").expect(204);

  expect((await phone.get("/api/auth/me")).status).toBe(401);
  expect((await laptop.get("/api/auth/me")).status).toBe(200);
  expect((await someoneElse.get("/api/auth/me")).status).toBe(200);
  await request(app).post("/api/auth/logout-others").expect(401);
});
