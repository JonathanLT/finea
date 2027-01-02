import { spawn, type SpawnOptions } from "node:child_process";
import { once } from "node:events";
import { createReadStream } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import { Readable, type Writable } from "node:stream";
import { text } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";

/** Shorter than the hour between two attempts. */
const TIMEOUT_MS = 30 * 60 * 1000;

export interface Command {
  command: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
}

/** The key is read from the environment, where the list of processes does not show it (046 FR-016). */
const openssl = (...options: string[]): Command => ({
  command: "openssl",
  args: ["enc", "-aes-256-cbc", "-pbkdf2", "-pass", "env:BACKUP_KEY", ...options]
});

function run({ command, args, env = process.env }: Command, stdio: SpawnOptions["stdio"]) {
  const child = spawn(command, args, { env, stdio, timeout: TIMEOUT_MS });
  let errors = "";
  child.stderr!.on("data", (chunk) => (errors += chunk));
  const done = once(child, "close").then(([code]) => {
    if (code === 0) return;
    // PostgreSQL quotes the row at fault on these lines.
    const lines = errors.split("\n").filter((line) => !/^(CONTEXT|DETAIL):/.test(line));
    throw new Error(`${command} (${code}): ${lines.join("\n").slice(0, 1000)}`);
  });
  return { child, done };
}

/** Waits for all of them, so that none still writes, then fails like the first that did. */
async function all(steps: Promise<unknown>[]) {
  const failed = (await Promise.allSettled(steps)).find(({ status }) => status === "rejected");
  if (failed) throw (failed as PromiseRejectedResult).reason;
}

/**
 * Writes a text, or what a command says, encrypted when there is a key: nothing in clear then
 * touches the disk. Under a temporary name until it is complete (027 FR-002).
 */
export async function writeOutput(file: string, source: Command | string, encrypt = false) {
  const partial = `${file}.${process.pid}.partiel`;
  const output = await open(partial, "w", 0o600);
  try {
    if (encrypt) {
      const cipher = run(openssl(), ["pipe", output.fd, "pipe"]);
      const command = typeof source === "string" ? null : run(source, ["ignore", "pipe", "pipe"]);
      const clear = command?.child.stdout ?? Readable.from([source as string]);
      await all([
        ...(command ? [command.done] : []),
        cipher.done,
        pipeline(clear, cipher.child.stdin!)
      ]);
    } else if (typeof source === "string") {
      await output.writeFile(source);
    } else {
      await run(source, ["ignore", output.fd, "pipe"]).done;
    }
    await output.sync();
    await rename(partial, file);
  } finally {
    await output.close();
    await rm(partial, { force: true });
  }
}

const isEncrypted = (file: string) => file.endsWith(".enc");

export async function readCopy(file: string): Promise<string> {
  if (!isEncrypted(file)) return text(createReadStream(file));
  const { child, done } = run({ ...openssl("-d", "-in", file) }, ["ignore", "pipe", "pipe"]);
  const [content] = await Promise.all([text(child.stdout!), done]);
  return content;
}

/** Gives a copy, in clear, to a command that reads it on its standard input. */
export async function feedCopy(file: string, command: Command) {
  const reader = run(command, ["pipe", "ignore", "pipe"]);
  const input = reader.child.stdin as Writable;
  if (!isEncrypted(file)) {
    return all([reader.done, pipeline(createReadStream(file), input)]);
  }
  const { child, done } = run(openssl("-d", "-in", file), ["ignore", "pipe", "pipe"]);
  await all([done, reader.done, pipeline(child.stdout!, input)]);
}
