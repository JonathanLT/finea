import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { requireFoyerAdmin } from "../../middleware/requireFoyerAdmin.js";
import { currencySchema } from "../../lib/currency.js";
import {
  createFoyer,
  deleteFoyer,
  leaveFoyer,
  listMyFoyers,
  resetFoyer,
  updateFoyer
} from "./foyers.service.js";

export const foyersRouter = Router();

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  currency: currencySchema.optional()
});

foyersRouter.post("/", requireAuth, async (req, res, next) => {
  try {
    const { name, currency } = createSchema.parse(req.body);
    res.status(201).json(await createFoyer(req.session.userId!, name, currency));
  } catch (err) {
    next(err);
  }
});

foyersRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await listMyFoyers(req.session.userId!));
  } catch (err) {
    next(err);
  }
});

foyersRouter.patch(
  "/:foyerId",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      const changes = createSchema.partial().parse(req.body);
      res.status(200).json(await updateFoyer(req.params.foyerId, req.session.userId!, changes));
    } catch (err) {
      next(err);
    }
  }
);

foyersRouter.post(
  "/:foyerId/reset",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      await resetFoyer(req.params.foyerId, req.session.userId!);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

foyersRouter.delete("/:foyerId", requireAuth, async (req, res, next) => {
  try {
    await deleteFoyer(req.params.foyerId, req.session.userId!);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

foyersRouter.delete(
  "/:foyerId/members/me",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      await leaveFoyer(req.params.foyerId, req.session.userId!);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
