import { Router } from "express";
import { z } from "zod";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { filterDateSchema } from "../transactions/transactions.validation.js";
import {
  exportRecurringRules,
  exportSavingsGoals,
  exportTemplate,
  exportTransactions
} from "./exports.service.js";

export const exportsRouter = Router();

const EXPORTS = {
  transactions: exportTransactions,
  "recurring-rules": exportRecurringRules,
  "savings-goals": exportSavingsGoals,
  template: exportTemplate
};
const paramsSchema = z.object({
  kind: z.enum(Object.keys(EXPORTS) as [keyof typeof EXPORTS])
});
const periodSchema = z.object({
  dateFrom: filterDateSchema.optional(),
  dateTo: filterDateSchema.optional()
});

exportsRouter.get(
  "/:foyerId/exports/:kind",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { kind } = paramsSchema.parse(req.params);
      const period = periodSchema.parse(req.query);
      const csv = await EXPORTS[kind](req.params.foyerId, requestLanguage(req), period);
      // Without the byte order mark, Excel reads the accents as another encoding.
      res.status(200).attachment(`finea-${kind}.csv`).send(`\ufeff${csv}`);
    } catch (err) {
      next(err);
    }
  }
);
