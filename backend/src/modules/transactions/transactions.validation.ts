import { z } from "zod";
import type { MessageKey } from "../../lib/i18n.js";

const EXPENSE_CATEGORIES = [
  "logement",
  "alimentation",
  "transport",
  "loisirs",
  "sante",
  "abonnements",
  "shopping",
  "epargne",
  "autre"
] as const;
const INCOME_CATEGORIES = ["salaire", "autres_revenus"] as const;

/** Those of the app. A foyer adds its own (categories.service.ts). */
export const CATEGORIES_BY_TYPE = {
  expense: EXPENSE_CATEGORIES,
  income: INCOME_CATEGORIES,
  transfer: ["virement"]
} as const;
export type BuiltInCategory = (typeof CATEGORIES_BY_TYPE)[keyof typeof CATEGORIES_BY_TYPE][number];

/** Saving more than planned is no overspending: "epargne" has goals instead of a budget. */
export const BUDGET_CATEGORIES = [
  "logement",
  "alimentation",
  "transport",
  "loisirs",
  "sante",
  "abonnements",
  "shopping",
  "autre"
] as const satisfies (typeof EXPENSE_CATEGORIES)[number][];

export const transactionTypeSchema = z.enum(["expense", "income", "transfer"]);
/** Only its form: `foyerCategories` then checks that the foyer has it, for this type. */
export const transactionCategorySchema = z.union([
  z.enum(Object.values(CATEGORIES_BY_TYPE).flat()),
  z.uuid()
]);

/** PostgreSQL stores amounts as 32-bit integers. */
export const MAX_AMOUNT_CENTS = 2_147_483_647;

export const amountCentsSchema = z
  .number()
  .int()
  .min(1, "Le montant doit être supérieur à zéro." satisfies MessageKey)
  .max(MAX_AMOUNT_CENTS, "Ce montant est trop élevé." satisfies MessageKey);

const INVALID_YEAR: MessageKey = "Cette date n'est pas valide. Vérifiez l'année saisie.";
// No lower bound: the filters are sent while the year is still being typed (0002, 0020…).
export const filterDateSchema = z.coerce.date().max(new Date("9999-12-31"), INVALID_YEAR);
// A mistyped year such as 0026 would make a recurring rule generate centuries of transactions.
export const dateSchema = filterDateSchema.min(new Date("1900-01-01"), INVALID_YEAR);

/** `foyerAccounts` then checks them. Null or absent: the main account. */
export const accountFieldsSchema = {
  accountId: z.uuid().nullish(),
  toAccountId: z.uuid().nullish()
};

export const transactionFieldsSchema = z.object({
  ...accountFieldsSchema,
  type: transactionTypeSchema,
  category: transactionCategorySchema,
  amountCents: amountCentsSchema,
  date: dateSchema,
  note: z.string().optional()
});
