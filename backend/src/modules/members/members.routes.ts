import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { requireFoyerAdmin } from "../../middleware/requireFoyerAdmin.js";
import { listMembers, promoteToAdmin, removeMember } from "./members.service.js";

export const membersRouter = Router();

membersRouter.get(
  "/:foyerId/members",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await listMembers(req.params.foyerId, req.session.userId!));
    } catch (err) {
      next(err);
    }
  }
);

membersRouter.delete(
  "/:foyerId/members/:userId",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      await removeMember(req.params.foyerId, req.session.userId!, req.params.userId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

const roleSchema = z.object({ role: z.literal("admin") });

membersRouter.patch(
  "/:foyerId/members/:userId/role",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      roleSchema.parse(req.body);
      const updated = await promoteToAdmin(
        req.params.foyerId,
        req.session.userId!,
        req.params.userId
      );
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  }
);
