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

/** The lowest balance expected until the end of the month (047). */
export interface LowPoint {
  date: string;
  amountCents: number;
  /** False when it is today's balance: nothing lower is expected. */
  projected: boolean;
}

export const alertsApi = {
  get: (foyerId: string) =>
    apiClient.get<{
      alerts: Alert[];
      upcoming: UpcomingOccurrence[];
      /** Absent from a copy kept offline by an older version. */
      lowPoint?: LowPoint & { belowThreshold: boolean };
    }>(`/foyers/${foyerId}/alerts`)
};
