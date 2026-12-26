import { Router } from "express";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { computeAlerts } from "./alerts.service.js";

export const alertsRouter = Router();

alertsRouter.get("/:foyerId/alerts", requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    res.status(200).json(await computeAlerts(req.params.foyerId, requestLanguage(req)));
  } catch (err) {
    next(err);
  }
});
