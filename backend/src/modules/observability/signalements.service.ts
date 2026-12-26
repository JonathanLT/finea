import { emailSender } from "../../lib/emailSender.js";
import { FRONTEND_ORIGIN } from "../../lib/frontendOrigin.js";
import { prisma } from "../../lib/prisma.js";
import type { Signalement, SignalementSeverity } from "@prisma/client";

export const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * Normalizes a request's method+path into a stable operation name: uuid path segments
 * become ":id", so the same route's errors/slowdowns group into one signalement
 * regardless of which record or foyer they concerned (FR-003's grouping depends on this
 * staying consistent across every captureSignalement call site — T025).
 */
export function routeOperation(method: string, path: string): string {
  return `${method} ${path.replace(UUID_PATTERN, ":id")}`;
}

interface CaptureSignalementParams {
  severity: SignalementSeverity;
  operation: string;
  detail: string;
  /** Distinguishes error types at the same operation in the fingerprint (financier/erreur only). */
  errorType?: string;
  foyerId?: string | null;
  recordReference?: string | null;
}

/**
 * Upserts a Signalement by fingerprint (data-model.md: severity+operation(+errorType) for
 * financier/erreur, severity+route for performance) — same fingerprint forever updates the
 * same row, no time window (spec.md Clarification 3). Notifies only on first occurrence.
 */
export async function captureSignalement(params: CaptureSignalementParams): Promise<Signalement> {
  const { severity, operation, detail, errorType, foyerId = null, recordReference = null } = params;
  const fingerprint =
    severity === "performance"
      ? `${severity}:${operation}`
      : `${severity}:${operation}:${errorType ?? "unknown"}`;
  const now = new Date();

  const signalement = await prisma.signalement.upsert({
    where: { fingerprint },
    create: {
      severity,
      fingerprint,
      operation,
      detail,
      foyerId,
      recordReference,
      occurrenceCount: 1,
      firstSeenAt: now,
      lastSeenAt: now
    },
    update: {
      detail,
      lastSeenAt: now,
      occurrenceCount: { increment: 1 }
    }
  });

  if (signalement.occurrenceCount === 1) {
    notifySignalement(signalement);
  }
  // Not awaited: whoever met the error gets an answer first.
  void emailOperator(signalement);

  return signalement;
}

/**
 * Tells whoever runs the server, once a day at most for the same incident (031). Never what the
 * error says, which may quote someone's data: the reference finds it in the `signalements` table.
 */
async function emailOperator(signalement: Signalement): Promise<void> {
  const to = process.env.ALERT_EMAIL;
  const { id, severity, operation, occurrenceCount, notifiedAt, lastSeenAt } = signalement;
  if (!to || severity === "performance") return;
  try {
    // Set beforehand: two requests that fail together send one email.
    const yesterday = new Date(lastSeenAt.getTime() - 24 * 60 * 60 * 1000);
    const { count } = await prisma.signalement.updateMany({
      where: { id, OR: [{ notifiedAt: null }, { notifiedAt: { lte: yesterday } }] },
      data: { notifiedAt: lastSeenAt }
    });
    if (count === 0) return;
    try {
      await emailSender.send(to, {
        language: "fr",
        subject:
          severity === "financier"
            ? "Finéa : un calcul est faux"
            : "Finéa : une erreur est survenue",
        body: [
          "Un incident vient d'être enregistré. Son détail est dans la table « signalements ».",
          [
            { label: "Opération", value: operation },
            { label: "Nombre de fois", value: String(occurrenceCount) },
            { label: "Référence", value: id }
          ]
        ],
        action: { label: "Ouvrir Finéa", url: FRONTEND_ORIGIN }
      });
    } catch (err) {
      await prisma.signalement.update({ where: { id }, data: { notifiedAt } });
      throw err;
    }
  } catch (err) {
    // Never a new incident, which would send an email in turn.
    console.error("Failed to email the operator:", err);
  }
}

/** research.md Decision 3: one function, one channel (the team's own logs) — no pluggable interface. */
export function notifySignalement(signalement: Signalement): void {
  console.error(
    `[SIGNALEMENT] ${JSON.stringify({
      id: signalement.id,
      severity: signalement.severity,
      operation: signalement.operation,
      fingerprint: signalement.fingerprint
    })}`
  );
}

/** Records an error that no request is there to report. */
export async function captureFailure(operation: string, err: unknown, foyerId?: string) {
  await captureSignalement({
    severity: "erreur",
    operation,
    detail: err instanceof Error ? (err.stack ?? err.message) : String(err),
    errorType: err instanceof Error ? err.name : undefined,
    foyerId
  });
}
