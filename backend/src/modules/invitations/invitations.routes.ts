import { Router } from "express";
import { z } from "zod";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { requireFoyerAdmin } from "../../middleware/requireFoyerAdmin.js";
import {
  acceptInvitation,
  cancelInvitation,
  createOrRefreshInvitation,
  getInvitationPreview,
  listPendingInvitations
} from "./invitations.service.js";

/** Mounted at /api/foyers — admin-only invitation management. */
export const invitationsRouter = Router();

const inviteSchema = z.object({ email: z.string().email() });

invitationsRouter.post(
  "/:foyerId/invitations",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      const { email } = inviteSchema.parse(req.body);
      const invitation = await createOrRefreshInvitation(
        req.params.foyerId,
        email,
        req.session.userId!,
        requestLanguage(req)
      );
      res
        .status(201)
        .json({ id: invitation.id, email: invitation.email, status: invitation.status });
    } catch (err) {
      next(err);
    }
  }
);

invitationsRouter.get(
  "/:foyerId/invitations",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      res.status(200).json(await listPendingInvitations(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

invitationsRouter.delete(
  "/:foyerId/invitations/:invitationId",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      await cancelInvitation(req.params.foyerId, req.params.invitationId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

/** Mounted at /api/invitations. The preview is public; accepting requires a session — a
 * signed-out person accepts via GET /api/auth/google?invitation=<token> instead (US2). */
export const publicInvitationsRouter = Router();

publicInvitationsRouter.get("/:token", async (req, res, next) => {
  try {
    res.status(200).json(await getInvitationPreview(req.params.token));
  } catch (err) {
    next(err);
  }
});

publicInvitationsRouter.post("/:token/accept", requireAuth, async (req, res, next) => {
  try {
    const result = await acceptInvitation(req.params.token, req.session.userId, undefined);
    res.status(200).json({ id: result.id, name: result.name });
  } catch (err) {
    next(err);
  }
});
