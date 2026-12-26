import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { listActivity } from "./activity.service.js";

export const activityRouter = Router();

const querySchema = z.object({ before: z.coerce.date().optional() });

activityRouter.get(
  "/:foyerId/activity",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { before } = querySchema.parse(req.query);
      res.status(200).json(await listActivity(req.params.foyerId, before));
    } catch (err) {
      next(err);
    }
  }
);
