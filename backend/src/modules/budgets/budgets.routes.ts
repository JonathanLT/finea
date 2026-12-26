import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { monthSchema } from "../dashboard/dashboard.validation.js";
import {
  amountCentsSchema,
  transactionCategorySchema
} from "../transactions/transactions.validation.js";
import { listBudgets, removeBudget, setBudget } from "./budgets.service.js";

export const budgetsRouter = Router();

const querySchema = z.object({ month: monthSchema.optional() });
const paramsSchema = z.object({ category: transactionCategorySchema });
const bodySchema = z.object({
  amountCents: amountCentsSchema,
  carryOver: z.boolean().default(false)
});

budgetsRouter.get("/:foyerId/budgets", requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    const { month } = querySchema.parse(req.query);
    res.status(200).json(await listBudgets(req.params.foyerId, month));
  } catch (err) {
    next(err);
  }
});

budgetsRouter.put(
  "/:foyerId/budgets/:category",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { category } = paramsSchema.parse(req.params);
      const budget = bodySchema.parse(req.body);
      await setBudget(req.params.foyerId, req.session.userId!, category, budget);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

budgetsRouter.delete(
  "/:foyerId/budgets/:category",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { category } = paramsSchema.parse(req.params);
      await removeBudget(req.params.foyerId, req.session.userId!, category);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
