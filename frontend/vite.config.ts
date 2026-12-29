import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** The commit being built, or "" without a Git history (specs/042-deployed-commit). */
function commit() {
  try {
    // shortcut: Git empties this log after 90 days without a new commit, read the refs if that matters.
    const log = readFileSync(new URL("../.git/logs/HEAD", import.meta.url), "utf8");
    return log.trimEnd().split("\n").at(-1)?.split(" ")[1] ?? "";
  } catch {
    return "";
  }
}

export default defineConfig({
  plugins: [react()],
  define: { "import.meta.env.VITE_COMMIT": JSON.stringify(commit()) },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001"
    }
  }
});
