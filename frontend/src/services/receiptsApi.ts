import { apiClient } from "./apiClient.js";
import type { Transaction } from "./transactionsApi.js";

const path = ({ foyerId, id }: Transaction) => `/foyers/${foyerId}/transactions/${id}/receipt`;

export const receiptsApi = {
  /** For images and links. It changes with the receipt: a browser keeps showing the old one else. */
  url: (tx: Transaction) => `/api${path(tx)}?v=${encodeURIComponent(tx.receipt!.createdAt)}`,
  /** Replaces the transaction's receipt, if it has one. */
  save: (tx: Transaction, file: File) =>
    apiClient.putFile(`${path(tx)}?${new URLSearchParams({ name: file.name })}`, file),
  /** Of all the receipts of the foyer. */
  usage: (foyerId: string) =>
    apiClient.get<{ usedBytes: number; limitBytes: number }>(`/foyers/${foyerId}/receipts/usage`),
  remove: (tx: Transaction) => apiClient.delete<void>(path(tx))
};
