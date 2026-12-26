import { Router } from "express";
import { limitByIp } from "../../middleware/rateLimit.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { confirmDevice, sendTestEmail } from "./notifications.service.js";
import { addDevice, pushStatus, pushSubscriptionSchema } from "./push.service.js";

export const notificationsRouter = Router();

notificationsRouter.post("/test", limitByIp(), requireAuth, async (req, res, next) => {
  try {
    await sendTestEmail(req.session.userId!);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get("/push", requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await pushStatus(req.session.userId!));
  } catch (err) {
    next(err);
  }
});

notificationsRouter.put("/push", limitByIp(), requireAuth, async (req, res, next) => {
  try {
    const subscription = pushSubscriptionSchema.parse(req.body);
    await addDevice(req.session.userId!, subscription);
    await confirmDevice(req.session.userId!, subscription.endpoint);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
