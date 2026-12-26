import { apiClient } from "./apiClient.js";
import type { TransactionCategory } from "./transactionsApi.js";

export interface CategoryBudget {
  category: TransactionCategory;
  /** For this month; null when none was set. */
  budgetCents: number | null;
  /** Left by the months before, on top of budgetCents; absent from an older offline copy. */
  carriedCents?: number;
  /** Whether what this month leaves is added to the next one. */
  carryOver?: boolean;
  spentCents: number;
}

export const budgetsApi = {
  list: (foyerId: string, month: string) =>
    apiClient.get<CategoryBudget[]>(`/foyers/${foyerId}/budgets?month=${month}`),
  /** From the current month on, like `remove`: past ones keep theirs. */
  set: (foyerId: string, category: TransactionCategory, amountCents: number, carryOver: boolean) =>
    apiClient.put<void>(`/foyers/${foyerId}/budgets/${category}`, { amountCents, carryOver }),
  remove: (foyerId: string, category: TransactionCategory) =>
    apiClient.delete<void>(`/foyers/${foyerId}/budgets/${category}`)
};
