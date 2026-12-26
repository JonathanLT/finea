import { apiClient } from "./apiClient.js";
import { t } from "../lib/i18n.js";

/** Null is the main account, the only one that a foyer starts with (033). */
export type AccountId = string | null;
export type AccountKind = "current" | "savings";

export interface Account {
  id: string;
  name: string;
  /** Savings are left out of the foyer's balance. */
  kind: AccountKind;
  openingBalanceCents: number;
  /** Deleted: past movements still show its name. */
  archived: boolean;
}

export const ACCOUNT_KINDS: Record<AccountKind, string> = {
  current: t("Compte du quotidien"),
  savings: t("Compte d'épargne")
};

let accounts: Account[] = [];

/** Set by AppLayout with the foyer on screen, like its currency. */
export function setAccounts(own: Account[]) {
  accounts = own;
}

/** False for a foyer that only has the main one: nothing then asks which. */
export const hasAccounts = () => accounts.length > 0;

export const accountName = (id: AccountId | undefined) =>
  accounts.find((account) => account.id === id)?.name ?? t("Compte principal");

export const isSavings = (id: AccountId) =>
  accounts.some((account) => account.id === id && account.kind === "savings");

/** Those to choose from, and `chosen` even if it was deleted since. */
export const accountOptions = (chosen: AccountId, withSavings: boolean): AccountId[] => [
  null,
  ...accounts
    .filter(
      ({ id, kind, archived }) =>
        id === chosen || (!archived && (withSavings || kind === "current"))
    )
    .map(({ id }) => id)
];

export const accountsApi = {
  create: (foyerId: string, name: string, kind: AccountKind, balanceCents: number) =>
    apiClient.post<void>(`/foyers/${foyerId}/accounts`, { name, kind, balanceCents }),
  rename: (foyerId: string, accountId: string, name: string) =>
    apiClient.patch<void>(`/foyers/${foyerId}/accounts/${accountId}`, { name }),
  remove: (foyerId: string, accountId: string) =>
    apiClient.delete<void>(`/foyers/${foyerId}/accounts/${accountId}`),
  /** Makes today's balance the one the bank shows. */
  setBalance: (foyerId: string, accountId: AccountId, balanceCents: number) =>
    apiClient.put<void>(`/foyers/${foyerId}/balance`, { accountId, balanceCents })
};
