import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Otherwise Google and the email server are set up without their settings.
it("loads .env before any module that reads it", () => {
  const server = readFileSync(new URL("../../src/server.ts", import.meta.url), "utf8");
  expect(server.match(/^import .*$/m)?.[0]).toBe('import "./lib/env.js";');
});
