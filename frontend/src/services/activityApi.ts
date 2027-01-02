import { apiClient } from "./apiClient.js";
import type { TransactionCategory } from "./transactionsApi.js";

export interface ActivityEntry {
  id: string;
  /** As it was at the time of the action. */
  actorName: string;
  action:
    | "created"
    | "updated"
    | "deleted"
    | "invited"
    | "joined"
    | "removed"
    | "left"
    | "imported"
    | "import_undone";
  subject:
    | "transaction"
    | "recurring_rule"
    | "savings_goal"
    | "budget"
    | "member"
    | "import"
    | "foyer"
    | "receipt"
    | "category"
    | "account";
  details: {
    category?: TransactionCategory;
    amountCents?: number;
    thresholdCents?: number;
    date?: string;
    note?: string | null;
    name?: string;
    active?: boolean;
    skippedDate?: string;
    carryOver?: boolean;
    restored?: boolean;
    reset?: boolean;
    entryType?: "contribution" | "withdrawal";
    fileName?: string;
    count?: number;
    currency?: string;
  };
  createdAt: string;
}

export const activityApi = {
  /** Newest first; `before` is the createdAt of the last entry already shown. */
  list: (foyerId: string, before?: string) =>
    apiClient.get<{ entries: ActivityEntry[]; hasMore: boolean }>(
      `/foyers/${foyerId}/activity${before ? `?${new URLSearchParams({ before })}` : ""}`
    )
};
