import { defineConfig } from "vitest/config";

// The tests delete every row, so they run on "<database>_test", never on the database itself.
if (!process.env.DATABASE_URL) process.loadEnvFile(new URL(".env", import.meta.url));
const testDatabaseUrl = new URL(process.env.DATABASE_URL!);
testDatabaseUrl.pathname += "_test";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    env: { DATABASE_URL: testDatabaseUrl.href },
    globalSetup: ["./tests/globalSetup.ts"],
    setupFiles: ["./tests/setup.ts"],
    // All test files share one live Postgres database and call resetDb();
    // running files in parallel would let one file's reset wipe another's
    // in-flight data.
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 15000
  }
});
