import { z } from "zod";
import { transactionCategorySchema } from "../transactions/transactions.validation.js";

// Enforced explicitly in imports.service.ts against the decoded CSV's byte length (FR-010);
// the route's own express.json() limit is set higher to leave room for JSON-escaping overhead.
export const MAX_CSV_BYTES = 10 * 1024 * 1024;

export const previewImportSchema = z.object({
  fileName: z.string().min(1),
  csv: z.string(),
  accountId: z.uuid().nullish()
});

export const confirmImportSchema = previewImportSchema.extend({
  declinedRecurringGroupKeys: z.array(z.string()).optional(),
  /** By key of the preview's labels (024). */
  categories: z.record(z.string(), transactionCategorySchema).optional(),
  /** Whether what a bank statement holds is marked as verified (024). */
  verify: z.boolean().optional()
});
