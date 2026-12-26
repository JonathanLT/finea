import { apiClient } from "./apiClient.js";
import type { TransactionType } from "./transactionsApi.js";

export interface Alert {
  key: string;
  severity: "warning" | "danger";
  label: string;
}

export interface UpcomingOccurrence {
  recurringRuleId: string;
  date: string;
  type: TransactionType;
  amountCents: number;
  label: string;
  /** Set when this expense would overdraw the foyer. */
  alert: Alert | null;
}

export const alertsApi = {
  get: (foyerId: string) =>
    apiClient.get<{ alerts: Alert[]; upcoming: UpcomingOccurrence[] }>(`/foyers/${foyerId}/alerts`)
};
