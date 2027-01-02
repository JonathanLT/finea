import path from "node:path";
import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import { authRouter } from "./modules/auth/auth.routes.js";
import { foyersRouter } from "./modules/foyers/foyers.routes.js";
import { membersRouter } from "./modules/members/members.routes.js";
import {
  invitationsRouter,
  publicInvitationsRouter
} from "./modules/invitations/invitations.routes.js";
import { transactionsRouter } from "./modules/transactions/transactions.routes.js";
import { recurringRulesRouter } from "./modules/recurring-rules/recurring-rules.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { savingsGoalsRouter } from "./modules/savings-goals/savings-goals.routes.js";
import { importsRouter } from "./modules/imports/imports.routes.js";
import { accountsRouter } from "./modules/accounts/accounts.routes.js";
import { activityRouter } from "./modules/activity/activity.routes.js";
import { budgetsRouter } from "./modules/budgets/budgets.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { alertsRouter } from "./modules/alerts/alerts.routes.js";
import { exportsRouter } from "./modules/exports/exports.routes.js";
import { receiptsRouter } from "./modules/receipts/receipts.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { backupsAreFine } from "./modules/backups/restore-check.service.js";
import { serveFrontend } from "./lib/frontend.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { limitRequests } from "./middleware/rateLimit.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { requireFoyerMember } from "./middleware/requireFoyerMember.js";
import { isDegraded, recordDuration } from "./modules/observability/performance-baseline.js";
import {
  captureSignalement,
  routeOperation
} from "./modules/observability/signalements.service.js";

const PgSession = connectPgSimple(session);
const pgPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export function createApp() {
  // The fallback below is public: anyone could sign a session with it.
  const production = process.env.NODE_ENV === "production";
  if (production && !process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is required in production");
  }
  const app = express();
  app.disable("x-powered-by");

  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      // An invitation link must not leak to the sites opened from it.
      "Referrer-Policy": "same-origin"
    });
    if (production) res.set("Strict-Transport-Security", "max-age=31536000");
    next();
  });

  // Before the session, so that a monitoring service costs one query (028 FR-007).
  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });

  // Apart from the one above: late copies must not make the app pass for stopped (046 FR-013).
  app.get("/api/health/backups", async (_req, res) => {
    const fine = await backupsAreFine().catch(() => false);
    res.status(fine ? 200 : 503).json({ status: fine ? "ok" : "late" });
  });

  // Unset, X-Forwarded-For is ignored: any client can forge it to dodge the rate limits.
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS) || false);

  app.use(
    session({
      store: new PgSession({ pool: pgPool, createTableIfMissing: true }),
      secret: process.env.SESSION_SECRET ?? "dev-secret",
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: production,
        maxAge: 30 * 24 * 60 * 60 * 1000
      }
    })
  );

  // FR-006/US4: times every request against its own route's rolling baseline
  // (performance-baseline.ts), not a single fixed threshold. Normalizes uuid path
  // segments to ":id" first, so the same route across different records/foyers shares
  // one baseline (research.md Decision 5).
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    // req.path is captured now, not inside "finish": Express resets it once routing
    // unwinds past this middleware, before "finish" fires.
    const route = routeOperation(req.method, req.path);
    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      if (isDegraded(route, durationMs)) {
        captureSignalement({
          severity: "performance",
          operation: route,
          detail: `Response took ${durationMs.toFixed(0)}ms for ${route}, well above its usual baseline`
        }).catch((err) => {
          console.error("Failed to capture signalement:", err);
        });
      }
      recordDuration(route, durationMs);
    });
    next();
  });

  // Stashed on req (not req.params, which Express resets once an error bubbles past this
  // router) so errorHandler.ts can still identify the foyer after the request fails
  // (017-production-observability FR-005).
  app.use("/api/foyers/:foyerId", (req, _res, next) => {
    req.observabilityFoyerId = req.params.foyerId;
    next();
  });

  app.use("/api", limitRequests());

  // A larger body limit than the app-wide default below, scoped to the two import
  // endpoints whose request carries the uploaded CSV text (research.md #3, FR-010). Must be
  // registered before the app-wide express.json() so it parses the body first; the later
  // one then sees req._body already set and skips re-parsing. Only for a member: such a body
  // from anyone else is refused without being read (045 FR-017).
  app.use(
    "/api/foyers/:foyerId/imports",
    requireAuth,
    requireFoyerMember,
    express.json({ limit: "15mb" })
  );
  app.use(express.json());

  app.use("/api/auth", authRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/foyers", foyersRouter);
  app.use("/api/foyers", membersRouter);
  app.use("/api/foyers", invitationsRouter);
  app.use("/api/invitations", publicInvitationsRouter);
  app.use("/api/foyers", transactionsRouter);
  app.use("/api/foyers", recurringRulesRouter);
  app.use("/api/foyers", dashboardRouter);
  app.use("/api/foyers", savingsGoalsRouter);
  app.use("/api/foyers", importsRouter);
  app.use("/api/foyers", activityRouter);
  app.use("/api/foyers", budgetsRouter);
  app.use("/api/foyers", categoriesRouter);
  app.use("/api/foyers", accountsRouter);
  app.use("/api/foyers", alertsRouter);
  app.use("/api/foyers", exportsRouter);
  app.use("/api/foyers", receiptsRouter);

  // In development, Vite serves it.
  if (production) serveFrontend(app, path.resolve("../frontend/dist"));

  app.use(errorHandler);

  return app;
}
