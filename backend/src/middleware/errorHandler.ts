import type { NextFunction, Request, Response } from "express";
import { z, ZodError } from "zod";
import { HttpError } from "../lib/httpError.js";
import { requestLanguage, translate, type MessageKey } from "../lib/i18n.js";
import { FinancialCalculationError } from "../lib/financialCalculationError.js";
import {
  captureSignalement,
  routeOperation,
  UUID_PATTERN
} from "../modules/observability/signalements.service.js";

// French defaults for every schema; a message set on the schema itself still wins.
z.config({
  customError: (issue): MessageKey => {
    if (issue.code === "invalid_format" && issue.format === "email") {
      return "Cette adresse email n'est pas valide.";
    }
    if (issue.code === "invalid_type" && issue.expected === "date") {
      return "Cette date n'est pas valide.";
    }
    const missing = issue.input === undefined || issue.input === null;
    if (missing || (issue.code === "too_small" && issue.origin === "string")) {
      return "Veuillez remplir tous les champs obligatoires.";
    }
    return "Certaines informations ne sont pas valides. Vérifiez votre saisie.";
  }
});

export async function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const language = requestLanguage(req);
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.messageIn(language) });
  }
  if (err instanceof ZodError) {
    // Every message of a schema is a MessageKey: checked there, or by customError above.
    const messages = new Set(err.issues.map((i) => translate(language, i.message as MessageKey)));
    return res.status(400).json({ message: [...messages].join(" ") });
  }

  // express.json() rejects a malformed or oversized body: the request's fault, not an incident.
  const bodyStatus = err instanceof Error && "type" in err && "status" in err ? err.status : null;
  if (bodyStatus === 413) {
    return res
      .status(413)
      .json({ message: translate(language, "Ce fichier est trop volumineux.") });
  }
  if (bodyStatus === 400) {
    return res
      .status(400)
      .json({ message: translate(language, "Cette requête n'a pas pu être lue.") });
  }

  console.error(`Unhandled error on ${req.method} ${req.path}:`, err);

  // FR-005/US3: identify the foyer/record this request concerned, by reference only —
  // never another record's own fields. req.params is reset by Express once the error
  // bubbles past the sub-router that matched :foyerId, so foyerId comes from the stash in
  // app.ts; recordReference is the one other uuid in the path (every id in this app is a
  // uuid) besides the foyer's own, omitted when there is none or more than one.
  const foyerId = req.observabilityFoyerId;
  const otherIds = (req.path.match(UUID_PATTERN) ?? []).filter((id) => id !== foyerId);
  const recordReference = otherIds.length === 1 ? `recordId=${otherIds[0]}` : undefined;

  try {
    if (err instanceof FinancialCalculationError) {
      await captureSignalement({
        severity: "financier",
        operation: err.operation,
        detail: `${err.message}\n${err.stack ?? ""}`,
        errorType: err.constructor.name,
        foyerId,
        recordReference
      });
    } else {
      await captureSignalement({
        severity: "erreur",
        operation: routeOperation(req.method, req.path),
        detail: err instanceof Error ? `${err.message}\n${err.stack ?? ""}` : String(err),
        errorType: err instanceof Error ? err.constructor.name : "UnknownError",
        foyerId,
        recordReference
      });
    }
  } catch (captureError) {
    // Observability must never break the real response — log and move on.
    console.error("Failed to capture signalement:", captureError);
  }

  res.status(500).json({
    message: translate(
      language,
      "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant."
    )
  });
}
