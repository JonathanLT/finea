import { execSync } from "node:child_process";
import type { TestProject } from "vitest/node";

/** Creates the test database when missing and applies the migrations. */
export default function setup({ config }: TestProject) {
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, ...config.env },
    stdio: ["ignore", "ignore", "inherit"]
  });
}
