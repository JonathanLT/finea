import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import {
  createAccount,
  deleteAccount,
  renameAccount,
  setCurrentBalance
} from "./accounts.service.js";

export const accountsRouter = Router();

// Negative when overdrawn.
const balanceCents = z.number().int();
const nameSchema = z.object({ name: z.string().trim().min(1).max(100) });
const createSchema = nameSchema.extend({ kind: z.enum(["current", "savings"]), balanceCents });
const balanceSchema = z.object({ balanceCents, accountId: z.uuid().nullish() });

// They are read with the foyer itself (foyers.service.ts), their balances with the dashboard.
accountsRouter.post(
  "/:foyerId/accounts",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      await createAccount(req.params.foyerId, req.session.userId!, createSchema.parse(req.body));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

accountsRouter.patch(
  "/:foyerId/accounts/:accountId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      const { foyerId, accountId } = req.params;
      await renameAccount(foyerId, req.session.userId!, accountId, nameSchema.parse(req.body).name);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

accountsRouter.delete(
  "/:foyerId/accounts/:accountId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      await deleteAccount(req.params.foyerId, req.session.userId!, req.params.accountId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

accountsRouter.put("/:foyerId/balance", requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    const { balanceCents, accountId } = balanceSchema.parse(req.body);
    await setCurrentBalance(
      req.params.foyerId,
      req.session.userId!,
      balanceCents,
      accountId ?? null
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
