import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { serveFrontend } from "../../src/lib/frontend.js";
import { prisma } from "../../src/lib/prisma.js";

describe("Production (028, 029)", () => {
  let directory: string;
  const site = express();

  beforeAll(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "finea-"));
    await mkdir(path.join(directory, "assets"));
    await writeFile(path.join(directory, "index.html"), "<script>go()</script><p>Finéa</p>");
    await writeFile(path.join(directory, "sw.js"), "");
    await writeFile(path.join(directory, "assets", "index-abc.js"), "");
    serveFrontend(site, directory);
  });
  afterAll(() => rm(directory, { recursive: true }));

  it("answers every page with the app, and nothing else", async () => {
    const page = await request(site).get("/foyers/1/dashboard").expect(200);
    expect(page.text).toContain("Finéa");
    await request(site).get("/assets/gone.js").expect(404);
    await request(site).get("/api/unknown").expect(404);
  });

  it("only keeps the files named after their content", async () => {
    const cache = async (url: string) => (await request(site).get(url)).headers["cache-control"];
    expect(await cache("/assets/index-abc.js")).toContain("immutable");
    expect(await cache("/sw.js")).toBe("no-cache");
    expect(await cache("/")).toBe("no-cache");
  });

  it("lets the page run its own scripts only, and nobody frame it", async () => {
    const policy = (await request(site).get("/")).headers["content-security-policy"];
    // echo -n 'go()' | openssl dgst -sha256 -binary | base64
    expect(policy).toContain(
      "script-src 'self' 'sha256-5KYv+PUboo5h+0+YAtGRPbwv5d/QxzHslP4YGnUaxRw='"
    );
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("unsafe");
  });

  it("protects every answer of the API", async () => {
    const { headers } = await request(createApp()).get("/api/auth/me");
    expect(headers).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "same-origin"
    });
    expect(headers).not.toHaveProperty("x-powered-by");
  });

  it("says whether the app and its database answer, without details", async () => {
    const app = createApp();
    await request(app).get("/api/health").expect(200, { status: "ok" });
    vi.spyOn(prisma, "$queryRaw").mockRejectedValueOnce(new Error("password for finea"));
    await request(app).get("/api/health").expect(503, { status: "unavailable" });
  });

  it("says apart whether the copies can be relied on (046)", async () => {
    const app = createApp();
    const check = (status: number, text: string) =>
      request(app).get("/api/health/backups").expect(status, { status: text });
    vi.stubEnv("BACKUP_DIR", directory);
    await check(503, "late");
    await writeFile(path.join(directory, "finea-base-2026-12-25.dump"), "");
    await check(200, "ok");
    await writeFile(path.join(directory, "finea-essai.json"), '{"ok":false}');
    await check(503, "late");
    await request(app).get("/api/health").expect(200);

    vi.stubEnv("BACKUP_DIR", "");
    await check(200, "ok");
    vi.stubEnv("NODE_ENV", "production");
    await check(503, "late");
    vi.unstubAllEnvs();
  });
});
