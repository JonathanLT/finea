import { z } from "zod";
import { HttpError } from "../../lib/httpError.js";
import type { MessageKey } from "../../lib/i18n.js";
import {
  accountFieldsSchema,
  amountCentsSchema,
  dateSchema,
  transactionCategorySchema,
  transactionTypeSchema
} from "../transactions/transactions.validation.js";

export const recurringFrequencySchema = z.enum(["weekly", "monthly", "yearly"]);

export const recurringRuleFieldsSchema = z
  .object({
    ...accountFieldsSchema,
    type: transactionTypeSchema,
    category: transactionCategorySchema,
    amountCents: amountCentsSchema,
    frequency: recurringFrequencySchema,
    startDate: dateSchema,
    endDate: dateSchema.nullish(),
    note: z.string().optional()
  })
  .superRefine((input, ctx) => {
    if (input.endDate && input.endDate < input.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "La date de fin ne peut pas précéder la première échéance." satisfies MessageKey,
        path: ["endDate"]
      });
    }
  });

export function assertEndDateNotBeforeStartDate(startDate: Date, endDate: Date | null | undefined) {
  if (endDate && endDate < startDate) {
    throw new HttpError(400, "La date de fin ne peut pas précéder la première échéance.");
  }
}
