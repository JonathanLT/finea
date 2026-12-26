import { Router } from "express";
import { requestLanguage } from "../../lib/i18n.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireFoyerAdmin } from "../../middleware/requireFoyerAdmin.js";
import { requireFoyerMember } from "../../middleware/requireFoyerMember.js";
import { confirmImportSchema, previewImportSchema } from "./imports.validation.js";
import {
  confirmImport,
  getImportBatchDetail,
  listImportBatches,
  previewImport,
  undoImportBatch
} from "./imports.service.js";

export const importsRouter = Router();

importsRouter.post(
  "/:foyerId/imports/preview",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      const input = previewImportSchema.parse(req.body);
      const preview = await previewImport(req.params.foyerId, input, requestLanguage(req));
      res.json(preview);
    } catch (err) {
      next(err);
    }
  }
);

importsRouter.post(
  "/:foyerId/imports/confirm",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      const input = confirmImportSchema.parse(req.body);
      const batch = await confirmImport(
        req.params.foyerId,
        req.session.userId!,
        input,
        requestLanguage(req)
      );
      res.status(201).json(batch);
    } catch (err) {
      next(err);
    }
  }
);

importsRouter.get("/:foyerId/imports", requireAuth, requireFoyerMember, async (req, res, next) => {
  try {
    res.json(await listImportBatches(req.params.foyerId));
  } catch (err) {
    next(err);
  }
});

importsRouter.get(
  "/:foyerId/imports/:importBatchId",
  requireAuth,
  requireFoyerMember,
  async (req, res, next) => {
    try {
      res.json(await getImportBatchDetail(req.params.foyerId, req.params.importBatchId));
    } catch (err) {
      next(err);
    }
  }
);

importsRouter.delete(
  "/:foyerId/imports/:importBatchId",
  requireAuth,
  requireFoyerMember,
  requireFoyerAdmin,
  async (req, res, next) => {
    try {
      await undoImportBatch(req.params.foyerId, req.session.userId!, req.params.importBatchId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
