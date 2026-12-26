import { apiClient } from "./apiClient.js";
import type { TransactionType } from "./transactionsApi.js";

/** One of the foyer's own categories, listed with the foyer. */
export interface Category {
  id: string;
  type: TransactionType;
  name: string;
  /** Deleted: past transactions still show its name. */
  archived: boolean;
}

export const categoriesApi = {
  create: (foyerId: string, name: string, type: TransactionType) =>
    apiClient.post<void>(`/foyers/${foyerId}/categories`, { name, type }),
  rename: (foyerId: string, categoryId: string, name: string) =>
    apiClient.patch<void>(`/foyers/${foyerId}/categories/${categoryId}`, { name }),
  remove: (foyerId: string, categoryId: string) =>
    apiClient.delete<void>(`/foyers/${foyerId}/categories/${categoryId}`)
};
