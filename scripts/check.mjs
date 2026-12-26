// `npm run check`: everything that must pass before a release, on both sides at once (030).
import { spawn } from "node:child_process";

const CHECKS = {
  backend: ["lint", "types", "test", "audit"],
  frontend: ["lint", "test", "build", "audit"]
};
const COMMANDS = {
  lint: "npm run -s lint -- --max-warnings 0",
  types: "npx tsc --noEmit -p .",
  test: "npm test",
  // Checks the types too.
  build: "npm run -s build",
  audit: "npm audit"
};

const run = (side, name) =>
  new Promise((resolve) => {
    const child = spawn(COMMANDS[name], {
      cwd: new URL(`../${side}`, import.meta.url),
      shell: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "✓" : "✗"} ${side} ${name}`);
      resolve(code === 0 ? "" : `\n--- ${side} ${name}\n${output}`);
    });
  });

const failures = (
  await Promise.all(
    Object.entries(CHECKS).flatMap(([side, names]) => names.map((name) => run(side, name)))
  )
).filter(Boolean);

console.log(failures.length === 0 ? "\nTout est bon." : failures.join("\n"));
process.exitCode = failures.length === 0 ? 0 : 1;
