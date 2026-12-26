import { Router } from "express";
import { z } from "zod";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import {
  countTransactions,
  deleteTransaction,
  editTransaction,
  listLabels,
  listTransactions,
  recordTransaction,
  setVerified
} from "./transactions.service.js";
import {
  filterDateSchema,
  transactionCategorySchema,
  transactionFieldsSchema,
  transactionTypeSchema
} from "./transactions.validation.js";

export const transactionsRouter = Router();

const countQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
  category: transactionCategorySchema.optional(),
  account: z.union([z.literal("principal").transform(() => null), z.uuid()]).optional(),
  member: z.uuid().optional(),
  dateFrom: filterDateSchema.optional(),
  dateTo: filterDateSchema.optional(),
  verified: z.stringbool().optional(),
  q: z.string().min(1).optional()
});

const listQuerySchema = countQuerySchema.extend({
  limit: z.coerce.number().int().min(1).optional(),
  offset: z.coerce.number().int().min(0).optional()
});

const recordSchema = transactionFieldsSchema.extend({ id: z.uuid().optional() });
const editSchema = transactionFieldsSchema.partial().extend({ version: z.number().int() });
const deleteQuerySchema = z.object({ version: z.coerce.number().int() });
const verifySchema = z.object({ verified: z.boolean(), version: z.number().int() });

transactionsRouter.post(
  "/:foyerId/transactions",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const input = recordSchema.parse(req.body);
      const transaction = await recordTransaction(req.params.foyerId, req.session.userId!, input);
      res.status(201).json(transaction);
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.get(
  "/:foyerId/transactions",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const filters = listQuerySchema.parse(req.query);
      res
        .status(200)
        .json(await listTransactions(req.params.foyerId, filters, requestLanguage(req)));
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.get(
  "/:foyerId/transactions/labels",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.status(200).json(await listLabels(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.get(
  "/:foyerId/transactions/count",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const filters = countQuerySchema.parse(req.query);
      res
        .status(200)
        .json(await countTransactions(req.params.foyerId, filters, requestLanguage(req)));
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.patch(
  "/:foyerId/transactions/:transactionId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version, ...changes } = editSchema.parse(req.body);
      const transaction = await editTransaction(
        req.params.foyerId,
        req.session.userId!,
        req.params.transactionId,
        version,
        changes
      );
      res.status(200).json(transaction);
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.delete(
  "/:foyerId/transactions/:transactionId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { version } = deleteQuerySchema.parse(req.query);
      await deleteTransaction(
        req.params.foyerId,
        req.session.userId!,
        req.params.transactionId,
        version
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.patch(
  "/:foyerId/transactions/:transactionId/verified",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { verified, version } = verifySchema.parse(req.body);
      const transaction = await setVerified(
        req.params.foyerId,
        req.session.userId!,
        req.params.transactionId,
        verified,
        version
      );
      res.status(200).json(transaction);
    } catch (err) {
      next(err);
    }
  }
);
