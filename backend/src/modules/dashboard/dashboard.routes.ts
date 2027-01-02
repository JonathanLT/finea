import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { filterDateSchema } from "../transactions/transactions.validation.js";
import {
  computeMonthlyOverview,
  computeMonthlyOverviews,
  expensesByCategory,
  monthlyTotals
} from "./dashboard.service.js";
import { computeDailyProjection } from "./daily-projection.js";
import { monthSchema } from "./dashboard.validation.js";

export const dashboardRouter = Router();

const dashboardQuerySchema = z.object({ month: monthSchema.optional() });
/** Who recorded it (035); everyone when absent. */
const member = z.uuid().optional();
const periodSchema = z.object({ dateFrom: filterDateSchema, dateTo: filterDateSchema, member });
const rangeSchema = z.object({
  month: monthSchema,
  count: z.coerce.number().int().min(1).max(24)
});
const monthlyTotalsSchema = rangeSchema.extend({ member });

dashboardRouter.get(
  "/:foyerId/dashboard",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { month } = dashboardQuerySchema.parse(req.query);
      res.status(200).json(await computeMonthlyOverview(req.params.foyerId, month));
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  "/:foyerId/dashboard/range",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { month, count } = rangeSchema.parse(req.query);
      res.status(200).json(await computeMonthlyOverviews(req.params.foyerId, month, count));
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  "/:foyerId/daily-projection",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { days, lowPoint } = await computeDailyProjection(req.params.foyerId);
      res.status(200).json({
        lowPoint,
        days: days.map(({ certainCents: _certainCents, ...day }) => day)
      });
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  "/:foyerId/expenses-by-category",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { dateFrom, dateTo, member } = periodSchema.parse(req.query);
      res.status(200).json(await expensesByCategory(req.params.foyerId, dateFrom, dateTo, member));
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  "/:foyerId/monthly-totals",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { month, count, member } = monthlyTotalsSchema.parse(req.query);
      res.status(200).json(await monthlyTotals(req.params.foyerId, month, count, member));
    } catch (err) {
      next(err);
    }
  }
);
