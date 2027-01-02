import express, { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { HttpError } from "../../lib/httpError.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { deleteReceipt, getReceipt, getReceiptUsage, saveReceipt } from "./receipts.service.js";

export const receiptsRouter = Router();

const PATH = "/:foyerId/transactions/:transactionId/receipt";
type Receipt = { foyerId: string; transactionId: string };
const nameSchema = z.object({ name: z.string().trim().min(1).max(255) });

function explainSize<P>(
  err: { status?: number },
  _req: Request<P>,
  _res: Response,
  next: NextFunction
) {
  next(
    err.status === 413
      ? new HttpError(413, "Ce fichier dépasse la taille maximale autorisée de 10 Mo.")
      : err
  );
}

receiptsRouter.put(
  PATH,
  requireAuth,
  requireFoyerMember,
  express.raw({ type: () => true, limit: "10mb" }),
  explainSize,
  async (req: Request<Receipt>, res: Response, next: NextFunction) => {
    try {
      const { name } = nameSchema.parse(req.query);
      // Not a buffer when the body is empty, or JSON that was parsed app-wide.
      const data = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      await saveReceipt(
        req.params.foyerId,
        req.session.userId!,
        req.params.transactionId,
        name,
        data
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

receiptsRouter.get(
  "/:foyerId/receipts/usage",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.json(await getReceiptUsage(req.params.foyerId));
    } catch (err) {
      next(err);
    }
  }
);

receiptsRouter.get(PATH, requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    const receipt = await getReceipt(req.params.foyerId, req.params.transactionId);
    const name = encodeURIComponent(receipt.fileName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`
    );
    res
      .status(200)
      .set({
        "Content-Type": receipt.contentType,
        "Content-Disposition": `inline; filename*=UTF-8''${name}`,
        // A replaced receipt must not come back, nor stay on a shared computer.
        "Cache-Control": "no-store"
      })
      .send(receipt.data);
  } catch (err) {
    next(err);
  }
});

receiptsRouter.delete(PATH, requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    await deleteReceipt(req.params.foyerId, req.session.userId!, req.params.transactionId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
