import { randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import { z } from "zod";
import { exchangeGoogleCode, getGoogleAuthUrl } from "../../lib/googleAuth.js";
import { FRONTEND_ORIGIN } from "../../lib/frontendOrigin.js";
import { HttpError } from "../../lib/httpError.js";
import { LANGUAGES } from "../../lib/i18n.js";
import { limitByIp } from "../../middleware/rateLimit.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { acceptInvitation } from "../invitations/invitations.service.js";
import {
  deleteAccount,
  endOtherSessions,
  findOrLinkOrCreateGoogleUser,
  getProfile,
  updateProfile
} from "./auth.service.js";

export const authRouter = Router();

const nameSchema = z.string().trim().min(1).max(100);
const profileSchema = z
  .object({
    firstName: nameSchema,
    lastName: nameSchema,
    language: z.enum(LANGUAGES),
    notifyUpcoming: z.boolean(),
    notifyAlerts: z.boolean(),
    notifyMonthly: z.boolean()
  })
  .partial();

const otherDevicesSchema = z.object({ endpoint: z.string().optional() }).default({});

/** Maps acceptInvitation's HttpError statuses to contracts/invitations-accept.md's redirect codes. */
const ACCEPT_ERROR_CODES: Record<number, string> = {
  403: "email_mismatch",
  404: "invalid",
  410: "invalid",
  409: "already_member"
};

/** Starts a new session: an id known before sign-in must not give access afterwards. */
function signIn(req: Request, userId: string) {
  return new Promise<void>((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId;
      resolve();
    });
  });
}

authRouter.get("/google", limitByIp(), (req, res) => {
  const invitation = req.query.invitation;
  req.session.googleOAuthState = randomUUID();
  req.session.pendingInvitationToken = typeof invitation === "string" ? invitation : undefined;
  res.redirect(getGoogleAuthUrl(req.session.googleOAuthState));
});

authRouter.get("/google/callback", async (req, res, next) => {
  const invitationToken = req.session.pendingInvitationToken;
  const expectedState = req.session.googleOAuthState;
  delete req.session.googleOAuthState;
  delete req.session.pendingInvitationToken;

  const authFailUrl = invitationToken
    ? `${FRONTEND_ORIGIN}/invitations/${invitationToken}?error=google_failed`
    : `${FRONTEND_ORIGIN}/auth?error=google_failed`;

  try {
    const { code, state, error } = req.query;
    if (error || typeof code !== "string" || !expectedState || state !== expectedState) {
      return res.redirect(authFailUrl);
    }

    const payload = await exchangeGoogleCode(code).catch(() => undefined);
    if (!payload) return res.redirect(authFailUrl);

    if (invitationToken) {
      try {
        const result = await acceptInvitation(invitationToken, undefined, payload);
        await signIn(req, result.userId);
        return res.redirect(`${FRONTEND_ORIGIN}/foyers/${result.id}/members`);
      } catch (err) {
        const errorCode = err instanceof HttpError ? ACCEPT_ERROR_CODES[err.status] : undefined;
        return res.redirect(
          `${FRONTEND_ORIGIN}/invitations/${invitationToken}?error=${errorCode ?? "google_failed"}`
        );
      }
    }

    const user = await findOrLinkOrCreateGoogleUser(payload);
    await signIn(req, user.id);
    res.redirect(FRONTEND_ORIGIN);
  } catch (err) {
    if (err instanceof HttpError && err.status === 403) {
      return res.redirect(`${FRONTEND_ORIGIN}/auth?error=invitation_only`);
    }
    // This is a full-page navigation: a refusal belongs on the sign-in page, not in raw JSON.
    if (err instanceof HttpError) return res.redirect(authFailUrl);
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await getProfile(req.session.userId!));
  } catch (err) {
    next(err);
  }
});

authRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await updateProfile(req.session.userId!, profileSchema.parse(req.body)));
  } catch (err) {
    next(err);
  }
});

authRouter.delete("/me", requireAuth, async (req, res, next) => {
  try {
    await deleteAccount(req.session.userId!);
    await endOtherSessions(req.session.userId!, req.sessionID);
    req.session.destroy((err) => (err ? next(err) : res.status(204).end()));
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.status(204).end();
  });
});

/** For a lost phone or a shared computer: this device alone stays signed in. */
authRouter.post("/logout-others", requireAuth, async (req, res, next) => {
  try {
    const { endpoint } = otherDevicesSchema.parse(req.body);
    await endOtherSessions(req.session.userId!, req.sessionID, endpoint);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
