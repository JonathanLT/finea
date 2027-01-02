import type { AccountId } from "./accountsApi.js";
import type { LowPoint } from "./alertsApi.js";
import { apiClient } from "./apiClient.js";
import type { TransactionCategory, TransactionType } from "./transactionsApi.js";

export interface ProjectedOccurrence {
  recurringRuleId: string;
  date: string;
  type: TransactionType;
  category: TransactionCategory;
  amountCents: number;
  /** What it changes in the foyer's balance: 0 for a transfer between everyday accounts. */
  effectCents?: number;
}

export interface EverydaySpending {
  category: TransactionCategory;
  source: "budget" | "history";
  /** Per month. */
  referenceCents: number;
  /** From today to the end of the month asked for. */
  estimatedCents: number;
}

/** Today's. */
export interface AccountBalance {
  id: AccountId;
  balanceCents: number;
}

export interface MonthlyOverview {
  month: string;
  isPastMonth: boolean;
  currentBalanceCents: number;
  /** Empty for a foyer that only has the main one; absent from an older offline copy. */
  accounts?: AccountBalance[];
  recordedIncomeCents: number;
  recordedExpenseCents: number;
  endOfMonthBalanceCents: number;
  endOfMonthBalanceIsProjected: boolean;
  upcomingOccurrences: ProjectedOccurrence[];
  /** Already taken off endOfMonthBalanceCents; empty for a past month. */
  everydaySpending: EverydaySpending[];
}

export interface DailyProjection {
  lowPoint: LowPoint;
  /** From today to the end of the month, or 7 days ahead if that is later. */
  days: {
    date: string;
    /** At the end of the day. */
    balanceCents: number;
    /** Everyday spending expected that day, already taken off the balance. */
    estimatedCents: number;
    movements: { category: TransactionCategory; note: string | null; effectCents: number }[];
  }[];
}

/** What was recorded in a month. */
export type MonthlyTotals = Pick<
  MonthlyOverview,
  "month" | "isPastMonth" | "recordedIncomeCents" | "recordedExpenseCents"
>;

export interface CategoryTotal {
  category: TransactionCategory;
  amountCents: number;
}

export const dashboardApi = {
  /** Categories without any expense over the period are left out. */
  expensesByCategory: (foyerId: string, dateFrom: string, dateTo: string, member?: string) =>
    apiClient.get<CategoryTotal[]>(
      `/foyers/${foyerId}/expenses-by-category?${new URLSearchParams({ dateFrom, dateTo, ...(member && { member }) })}`
    ),

  /** The `count` months ending with `month`, oldest first; of one member, or of the whole foyer. */
  monthlyTotals: (foyerId: string, month: string, count: number, member?: string) =>
    apiClient.get<MonthlyTotals[]>(
      `/foyers/${foyerId}/monthly-totals?${new URLSearchParams({ month, count: String(count), ...(member && { member }) })}`
    ),

  daily: (foyerId: string) => apiClient.get<DailyProjection>(`/foyers/${foyerId}/daily-projection`),

  get: (foyerId: string, month?: string) =>
    apiClient.get<MonthlyOverview>(`/foyers/${foyerId}/dashboard${month ? `?month=${month}` : ""}`),

  /** The `count` months ending with `lastMonth`, oldest first. */
  getRange: (foyerId: string, lastMonth: string, count: number) =>
    apiClient.get<MonthlyOverview[]>(
      `/foyers/${foyerId}/dashboard/range?${new URLSearchParams({ month: lastMonth, count: String(count) })}`
    )
};
