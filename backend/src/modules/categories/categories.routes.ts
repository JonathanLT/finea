import { Router } from "express";
import { z } from "zod";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { createCategory, deleteCategory, renameCategory } from "./categories.service.js";

export const categoriesRouter = Router();

const nameSchema = z.object({ name: z.string().trim().min(1).max(100) });
const createSchema = nameSchema.extend({ type: z.enum(["expense", "income"]) });

// They are read with the foyer itself (foyers.service.ts).
categoriesRouter.post(
  "/:foyerId/categories",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const input = createSchema.parse(req.body);
      await createCategory(req.params.foyerId, req.session.userId!, input, requestLanguage(req));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

categoriesRouter.patch(
  "/:foyerId/categories/:categoryId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { foyerId, categoryId } = req.params;
      const { name } = nameSchema.parse(req.body);
      await renameCategory(foyerId, req.session.userId!, categoryId, name, requestLanguage(req));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

categoriesRouter.delete(
  "/:foyerId/categories/:categoryId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      await deleteCategory(req.params.foyerId, req.session.userId!, req.params.categoryId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
