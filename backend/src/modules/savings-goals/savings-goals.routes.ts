import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import {
  createGoal,
  deleteGoal,
  editGoal,
  listEntries,
  listGoals,
  recordEntry,
  setDefaultGoal
} from "./savings-goals.service.js";
import { goalEntryFieldsSchema, goalFieldsSchema } from "./savings-goals.validation.js";

export const savingsGoalsRouter = Router();

const editSchema = goalFieldsSchema.partial().extend({ version: z.number().int() });
const deleteQuerySchema = z.object({ version: z.coerce.number().int() });
const entrySchema = goalEntryFieldsSchema.extend({ version: z.number().int() });
const defaultSchema = z.object({ isDefault: z.boolean(), version: z.number().int() });

savingsGoalsRouter.post(
  "/:foyerId/savings-goals",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const input = goalFieldsSchema.parse(req.body);
      const goal = await createGoal(req.params.foyerId, req.session.userId!, input);
      res.status(201).json(goal);
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.get(
  "/:foyerId/savings-goals",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await listGoals(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.patch(
  "/:foyerId/savings-goals/:goalId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version, ...changes } = editSchema.parse(req.body);
      const goal = await editGoal(
        req.params.foyerId,
        req.session.userId!,
        req.params.goalId,
        version,
        changes
      );
      res.status(200).json(goal);
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.delete(
  "/:foyerId/savings-goals/:goalId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version } = deleteQuerySchema.parse(req.query);
      await deleteGoal(req.params.foyerId, req.session.userId!, req.params.goalId, version);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.post(
  "/:foyerId/savings-goals/:goalId/entries",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version, ...input } = entrySchema.parse(req.body);
      const goal = await recordEntry(
        req.params.foyerId,
        req.params.goalId,
        req.session.userId!,
        input,
        version
      );
      res.status(201).json(goal);
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.get(
  "/:foyerId/savings-goals/:goalId/entries",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await listEntries(req.params.foyerId, req.params.goalId));
    } catch (err) {
      next(err);
    }
  }
);

savingsGoalsRouter.patch(
  "/:foyerId/savings-goals/:goalId/default",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { isDefault, version } = defaultSchema.parse(req.body);
      const goal = await setDefaultGoal(
        req.params.foyerId,
        req.session.userId!,
        req.params.goalId,
        isDefault,
        version
      );
      res.status(200).json(goal);
    } catch (err) {
      next(err);
    }
  }
);
