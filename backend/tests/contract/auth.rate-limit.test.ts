import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { resetDb } from "../helpers.js";

const app = createApp();

const google = (target = app) => request(target).get("/api/auth/google");

async function useUpIpLimit() {
  for (let i = 0; i < 10; i++) await google();
}

/** Only the clock is faked: timers must keep running for the HTTP requests. */
function advanceMinutes(minutes: number) {
  const later = Date.now() + minutes * 60_000;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(later);
}

beforeEach(resetDb);
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
afterAll(() => prisma.$disconnect());

describe("limit per IP address on /api/auth/google", () => {
  it("refuses the 11th request, then accepts again after 15 minutes", async () => {
    await useUpIpLimit();

    const refused = await google();
    expect(refused.status).toBe(429);
    expect(refused.body).toEqual({
      message: "Trop de tentatives. Patientez 15 minutes avant de réessayer."
    });

    advanceMinutes(14);
    expect((await google()).status).toBe(429);
    advanceMinutes(1);
    expect((await google()).status).toBe(302);
  });

  it("ignores X-Forwarded-For unless a proxy is declared", async () => {
    // express-rate-limit warns about the unexpected header.
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await useUpIpLimit();
    expect((await google().set("X-Forwarded-For", "203.0.113.1")).status).toBe(429);
    logged.mockRestore();

    vi.stubEnv("TRUST_PROXY_HOPS", "1");
    const proxied = createApp();
    const from = (forwardedFor: string) => google(proxied).set("X-Forwarded-For", forwardedFor);
    for (let i = 0; i < 10; i++) await from("203.0.113.1");
    expect((await from("203.0.113.1")).status).toBe(429);
    // Only the address added by the proxy counts, not what the client put before it.
    expect((await from("198.51.100.9, 203.0.113.1")).status).toBe(429);
    expect((await from("203.0.113.2")).status).toBe(302);
  });
});
