import { accountName, hasAccounts, type AccountId } from "../services/accountsApi.js";
import {
  CATEGORY_LABELS,
  type TransactionCategory,
  type TransactionType
} from "../services/transactionsApi.js";
import { formatCents, formatSignedCents } from "./currency.js";
import { t } from "./i18n.js";

interface Movement {
  type: TransactionType;
  amountCents: number;
}

/** Signed, except a transfer: what one account loses, another gains. */
export function formatMovement({ type, amountCents }: Movement): string {
  if (type === "transfer") return formatCents(amountCents);
  return formatSignedCents(type === "income" ? amountCents : -amountCents);
}

export const MOVEMENT_TONES: Record<TransactionType, string> = {
  expense: "text-expense-text",
  income: "text-positive-text",
  transfer: "text-ink"
};

/** Its category, and its accounts once the foyer has several. */
export function describeMovement({
  type,
  category,
  accountId,
  toAccountId
}: {
  type: TransactionType;
  category: TransactionCategory;
  accountId?: AccountId;
  toAccountId?: AccountId;
}): string {
  if (type === "transfer") {
    return t("De {from} vers {to}", { from: accountName(accountId), to: accountName(toAccountId) });
  }
  const label = CATEGORY_LABELS[category];
  return hasAccounts() ? `${label} • ${accountName(accountId)}` : label;
}
