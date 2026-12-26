import { captureSignalement } from "./signalements.service.js";

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

function capture(operation: string, err: Error): void {
  captureSignalement({
    severity: "erreur",
    operation,
    detail: `${err.message}\n${err.stack ?? ""}`,
    errorType: err.constructor.name,
    foyerId: null
  }).catch((captureError) => {
    console.error("Failed to capture signalement:", captureError);
  });
}

/**
 * Captures errors outside any Express request (spec.md Edge Case: e.g. startup) — same
 * pipeline as errorHandler.ts, with no foyer concerned. Does not exit the process: this
 * feature only signals the error, it does not change existing crash/restart behavior.
 */
export function registerProcessErrorHandlers(): void {
  process.on("uncaughtException", (err) => capture("process.uncaughtException", err));
  process.on("unhandledRejection", (reason) =>
    capture("process.unhandledRejection", toError(reason))
  );
}
