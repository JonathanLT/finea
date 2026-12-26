import type { AccountId } from "./accountsApi.js";
import { apiClient } from "./apiClient.js";
import type { TransactionCategory, TransactionType } from "./transactionsApi.js";

export interface ImportBatch {
  id: string;
  foyerId: string;
  createdByUserId: string;
  fileName: string;
  totalRows: number;
  importedCount: number;
  duplicateCount: number;
  problemCount: number;
  undoneAt: string | null;
  createdAt: string;
}

export interface ImportBatchDetail extends ImportBatch {
  affected: {
    editedCount: number;
    verifiedCount: number;
    linkedGoalEntryCount: number;
  };
}

export interface ImportRowIssue {
  rowNumber: number;
  reason: string;
}

export interface RecurringGroupSuggestion {
  key: string;
  type: string;
  category: string;
  amountCents: number;
  note?: string;
  frequency: "weekly" | "monthly" | "yearly";
  rowNumbers: number[];
  startDate: string;
  lastDate: string;
}

/** The rows of a bank statement that share a label. */
export interface LabelGroup {
  key: string;
  label: string;
  type: TransactionType;
  category: TransactionCategory;
  /** Whether the foyer or the file already gave it a category. */
  known: boolean;
  count: number;
  amountCents: number;
}

export interface GoalMapping {
  goalName: string;
  rowNumbers: number[];
  existingGoalId: string | null;
}

/** Recorded by a recurring rule, but no row of the statement has its amount. */
export interface MissingOccurrence {
  id: string;
  label: string;
  amountCents: number;
  date: string;
}

export interface ImportPreview {
  fileName: string;
  totalRows: number;
  importCount: number;
  /** What the statement adds, plus what it confirms and nobody verified yet; 0 for another file. */
  verifiableCount: number;
  duplicates: ImportRowIssue[];
  /** Empty unless the file is a bank statement. */
  missingOccurrences: MissingOccurrence[];
  problems: ImportRowIssue[];
  /** Empty unless the file is a bank statement. */
  labels: LabelGroup[];
  recurringGroups: RecurringGroupSuggestion[];
  goalMappings: GoalMapping[];
}

export interface ImportChoices {
  /** Whose statement it is. */
  accountId: AccountId;
  declinedRecurringGroupKeys: string[];
  /** By key of a label. */
  categories: Record<string, TransactionCategory>;
  /** Whether what a statement holds is marked as verified. */
  verify: boolean;
}

export const importsApi = {
  preview: (foyerId: string, fileName: string, csv: string, accountId: AccountId) =>
    apiClient.post<ImportPreview>(`/foyers/${foyerId}/imports/preview`, {
      fileName,
      csv,
      accountId
    }),
  confirm: (foyerId: string, fileName: string, csv: string, choices: ImportChoices) =>
    apiClient.post<ImportBatchDetail>(`/foyers/${foyerId}/imports/confirm`, {
      fileName,
      csv,
      ...choices
    }),
  list: (foyerId: string) => apiClient.get<ImportBatch[]>(`/foyers/${foyerId}/imports`),
  get: (foyerId: string, importBatchId: string) =>
    apiClient.get<ImportBatchDetail>(`/foyers/${foyerId}/imports/${importBatchId}`),
  undo: (foyerId: string, importBatchId: string) =>
    apiClient.delete(`/foyers/${foyerId}/imports/${importBatchId}`)
};
