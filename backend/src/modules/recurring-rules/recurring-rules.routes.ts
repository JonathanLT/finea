import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import {
  createRecurringRule,
  deleteRecurringRule,
  editRecurringRule,
  listRecurringRules,
  restoreSkipped,
  setActive,
  skipNextOccurrence
} from "./recurring-rules.service.js";
import { recurringRuleFieldsSchema } from "./recurring-rules.validation.js";
import { suggestRecurringRules } from "./suggestions.service.js";

export const recurringRulesRouter = Router();

const editSchema = z
  .object(recurringRuleFieldsSchema.shape)
  .omit({ startDate: true })
  .partial()
  .extend({ version: z.number().int() });
const skipSchema = z.object({
  date: z.iso.date().pipe(z.coerce.date()),
  version: z.number().int()
});
const deleteQuerySchema = z.object({ version: z.coerce.number().int() });
const activeSchema = z.object({ active: z.boolean(), version: z.number().int() });

recurringRulesRouter.post(
  "/:foyerId/recurring-rules",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const input = recurringRuleFieldsSchema.parse(req.body);
      const rule = await createRecurringRule(req.params.foyerId, req.session.userId!, input);
      res.status(201).json(rule);
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.get(
  "/:foyerId/recurring-rules",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await listRecurringRules(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.get(
  "/:foyerId/recurring-rules/suggestions",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await suggestRecurringRules(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.patch(
  "/:foyerId/recurring-rules/:ruleId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version, ...changes } = editSchema.parse(req.body);
      const rule = await editRecurringRule(
        req.params.foyerId,
        req.session.userId!,
        req.params.ruleId,
        version,
        changes
      );
      res.status(200).json(rule);
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.patch(
  "/:foyerId/recurring-rules/:ruleId/active",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { active, version } = activeSchema.parse(req.body);
      const rule = await setActive(
        req.params.foyerId,
        req.session.userId!,
        req.params.ruleId,
        active,
        version
      );
      res.status(200).json(rule);
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.post(
  "/:foyerId/recurring-rules/:ruleId/skip",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { date, version } = skipSchema.parse(req.body);
      const { foyerId, ruleId } = req.params;
      res
        .status(200)
        .json(await skipNextOccurrence(foyerId, req.session.userId!, ruleId, date, version));
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.delete(
  "/:foyerId/recurring-rules/:ruleId/skip",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version } = deleteQuerySchema.parse(req.query);
      const { foyerId, ruleId } = req.params;
      res.status(200).json(await restoreSkipped(foyerId, req.session.userId!, ruleId, version));
    } catch (err) {
      next(err);
    }
  }
);

recurringRulesRouter.delete(
  "/:foyerId/recurring-rules/:ruleId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version } = deleteQuerySchema.parse(req.query);
      await deleteRecurringRule(
        req.params.foyerId,
        req.session.userId!,
        req.params.ruleId,
        version
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
