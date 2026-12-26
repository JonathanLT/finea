import type { RecurringFrequency, TransactionType } from "@prisma/client";
import type { MessageKey } from "../../lib/i18n.js";
import type { BuiltInCategory } from "./transactions.validation.js";

// French names shown to members outside the app (emails, exports); translated by lib/i18n.ts.
export const CATEGORY_LABELS: Record<BuiltInCategory, MessageKey> = {
  logement: "Logement",
  alimentation: "Alimentation",
  transport: "Transport",
  loisirs: "Loisirs",
  sante: "Santé",
  abonnements: "Abonnements",
  shopping: "Shopping",
  epargne: "Épargne",
  autre: "Autres",
  salaire: "Salaire",
  autres_revenus: "Autres revenus",
  virement: "Virement"
};

export const TYPE_LABELS: Record<TransactionType, MessageKey> = {
  expense: "Dépense",
  income: "Revenu",
  transfer: "Virement"
};

export const FREQUENCY_LABELS: Record<RecurringFrequency, MessageKey> = {
  weekly: "Toutes les semaines",
  monthly: "Tous les mois",
  yearly: "Tous les ans"
};
