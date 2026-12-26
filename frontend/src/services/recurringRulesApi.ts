import type { AccountId } from "./accountsApi.js";
import { apiClient } from "./apiClient.js";
import type { TransactionCategory, TransactionType } from "./transactionsApi.js";
import { t } from "../lib/i18n.js";

export type RecurringFrequency = "weekly" | "monthly" | "yearly";

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  weekly: t("Toutes les semaines"),
  monthly: t("Tous les mois"),
  yearly: t("Tous les ans")
};

export interface RecurringRule {
  id: string;
  foyerId: string;
  createdByUserId: string;
  accountId: AccountId;
  toAccountId: AccountId;
  type: TransactionType;
  category: TransactionCategory;
  amountCents: number;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
  note: string | null;
  active: boolean;
  nextOccurrenceDate: string | null;
  /** Still to come, and that a member skipped; absent from an older offline copy. */
  skippedDates?: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** What the members keep recording by hand; `startDate` is the next due date. */
export interface RecurringRuleSuggestion extends Pick<
  RecurringRule,
  "accountId" | "type" | "category" | "amountCents" | "frequency" | "startDate" | "note"
> {
  count: number;
}

export interface RecurringRuleInput {
  accountId?: AccountId;
  toAccountId?: AccountId;
  type: TransactionType;
  category: TransactionCategory;
  amountCents: number;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string | null;
  note?: string;
}

export const recurringRulesApi = {
  create: (foyerId: string, input: RecurringRuleInput) =>
    apiClient.post<RecurringRule>(`/foyers/${foyerId}/recurring-rules`, input),

  list: (foyerId: string) => apiClient.get<RecurringRule[]>(`/foyers/${foyerId}/recurring-rules`),

  suggestions: (foyerId: string) =>
    apiClient.get<RecurringRuleSuggestion[]>(`/foyers/${foyerId}/recurring-rules/suggestions`),

  update: (
    foyerId: string,
    ruleId: string,
    changes: Partial<Omit<RecurringRuleInput, "startDate">>,
    version: number
  ) =>
    apiClient.patch<RecurringRule>(`/foyers/${foyerId}/recurring-rules/${ruleId}`, {
      ...changes,
      version
    }),

  /** `date` is the next occurrence, as shown: refused if it no longer is. */
  skip: (foyerId: string, ruleId: string, date: string, version: number) =>
    apiClient.post<RecurringRule>(`/foyers/${foyerId}/recurring-rules/${ruleId}/skip`, {
      date,
      version
    }),
  restoreSkipped: (foyerId: string, ruleId: string, version: number) =>
    apiClient.delete<RecurringRule>(
      `/foyers/${foyerId}/recurring-rules/${ruleId}/skip?version=${version}`
    ),

  setActive: (foyerId: string, ruleId: string, active: boolean, version: number) =>
    apiClient.patch<RecurringRule>(`/foyers/${foyerId}/recurring-rules/${ruleId}/active`, {
      active,
      version
    }),

  remove: (foyerId: string, ruleId: string, version: number) =>
    apiClient.delete<void>(`/foyers/${foyerId}/recurring-rules/${ruleId}?version=${version}`)
};
