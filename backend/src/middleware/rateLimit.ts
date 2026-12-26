import type { Request } from "express";
import { MemoryStore, rateLimit, type Options } from "express-rate-limit";
import { requestLanguage, translate } from "../lib/i18n.js";

const MINUTE = 60 * 1000;

/** Every limiter's counters, exported so that each test can start from zero. */
export const rateLimitStores: MemoryStore[] = [];

// shortcut: counters live in this process, use a shared store when running several instances.
function limiter(options: Partial<Options>) {
  const store = new MemoryStore();
  rateLimitStores.push(store);
  return rateLimit({ ...options, store, legacyHeaders: false });
}

/** Call it once per route, so that each route counts on its own. */
export const limitByIp = () =>
  limiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    message: (req: Request) => ({
      message: translate(
        requestLanguage(req),
        "Trop de tentatives. Patientez 15 minutes avant de réessayer."
      )
    })
  });

/** Answers as if the email had been sent: a refusal must not stand out. */
export const limitByEmailSilently = (getEmail: (body: unknown) => string) =>
  limiter({
    windowMs: 60 * MINUTE,
    limit: 3,
    // Accounts may differ only by case, yet share one mailbox.
    keyGenerator: (req) => getEmail(req.body).toLowerCase(),
    handler: (_req, res) => {
      res.status(204).end();
    }
  });
