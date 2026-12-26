import { z } from "zod";
import { amountCentsSchema, dateSchema } from "../transactions/transactions.validation.js";

export const goalEntryTypeSchema = z.enum(["contribution", "withdrawal"]);

export const goalFieldsSchema = z.object({
  name: z.string().trim().min(1),
  /** Absent or null: an open-ended goal with no target to reach (FR: "infinite" target). */
  targetAmountCents: amountCentsSchema.nullish(),
  targetDate: dateSchema.nullish()
});

export const goalEntryFieldsSchema = z.object({
  type: goalEntryTypeSchema,
  amountCents: amountCentsSchema,
  date: dateSchema,
  note: z.string().optional()
});
