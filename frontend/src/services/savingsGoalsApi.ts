import { apiClient } from "./apiClient.js";

export type GoalEntryType = "contribution" | "withdrawal";
export type GoalEntryOrigin = "manual" | "automatic";

export interface SavingsGoal {
  id: string;
  foyerId: string;
  createdByUserId: string;
  name: string;
  targetAmountCents: number | null;
  targetDate: string | null;
  savedAmountCents: number;
  progressPercent: number | null;
  achieved: boolean;
  overdue: boolean;
  isDefault: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalInput {
  name: string;
  targetAmountCents: number | null;
  targetDate?: string | null;
}

export interface GoalEntryInput {
  type: GoalEntryType;
  amountCents: number;
  date: string;
  note?: string;
}

export interface GoalEntry {
  id: string;
  goalId: string;
  type: GoalEntryType;
  amountCents: number;
  date: string;
  note: string | null;
  recordedByUserId: string;
  origin: GoalEntryOrigin;
  createdAt: string;
  updatedAt: string;
}

export const savingsGoalsApi = {
  create: (foyerId: string, input: SavingsGoalInput) =>
    apiClient.post<SavingsGoal>(`/foyers/${foyerId}/savings-goals`, input),

  list: (foyerId: string) => apiClient.get<SavingsGoal[]>(`/foyers/${foyerId}/savings-goals`),

  update: (foyerId: string, goalId: string, changes: Partial<SavingsGoalInput>, version: number) =>
    apiClient.patch<SavingsGoal>(`/foyers/${foyerId}/savings-goals/${goalId}`, { ...changes, version }),

  recordEntry: (foyerId: string, goalId: string, input: GoalEntryInput, version: number) =>
    apiClient.post<SavingsGoal>(`/foyers/${foyerId}/savings-goals/${goalId}/entries`, { ...input, version }),

  remove: (foyerId: string, goalId: string, version: number) =>
    apiClient.delete<void>(`/foyers/${foyerId}/savings-goals/${goalId}?version=${version}`),

  setDefault: (foyerId: string, goalId: string, isDefault: boolean, version: number) =>
    apiClient.patch<SavingsGoal>(`/foyers/${foyerId}/savings-goals/${goalId}/default`, {
      isDefault,
      version
    }),

  listEntries: (foyerId: string, goalId: string) =>
    apiClient.get<GoalEntry[]>(`/foyers/${foyerId}/savings-goals/${goalId}/entries`)
};
