import type { AccountId } from "./accountsApi.js";
import { apiClient } from "./apiClient.js";
import type { Category } from "./categoriesApi.js";
import { t } from "../lib/i18n.js";

/** A transfer goes from one account to another: neither an expense nor an income (033). */
export type TransactionType = "expense" | "income" | "transfer";

/** A key of the app, or the id of one of the foyer's own categories. */
export type TransactionCategory = string;

const BUILT_IN = {
  expense: [
    "logement",
    "alimentation",
    "transport",
    "loisirs",
    "sante",
    "abonnements",
    "shopping",
    "epargne",
    "autre"
  ],
  income: ["salaire", "autres_revenus"],
  transfer: ["virement"]
};

/** Those to choose from. The foyer's own come before the last one, which takes the rest. */
export const CATEGORIES_BY_TYPE: Record<TransactionType, TransactionCategory[]> = { ...BUILT_IN };

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  logement: t("Logement"),
  alimentation: t("Alimentation"),
  transport: t("Transport"),
  loisirs: t("Loisirs"),
  sante: t("Santé"),
  abonnements: t("Abonnements"),
  shopping: t("Shopping"),
  epargne: t("Épargne"),
  autre: t("Autres"),
  salaire: t("Salaire"),
  autres_revenus: t("Autres revenus"),
  virement: t("Virement")
};

const chartColors: Record<TransactionCategory, string> = {};
const CUSTOM_COLORS = 3;

/** Set by AppLayout with the foyer on screen, like its currency (032). */
export function setCategories(own: Category[]) {
  for (const type of ["expense", "income"] as const) {
    const ids = own.filter((c) => c.type === type && !c.archived).map((c) => c.id);
    CATEGORIES_BY_TYPE[type] = [...BUILT_IN[type].slice(0, -1), ...ids, BUILT_IN[type].at(-1)!];
  }
  own.forEach(({ id, name }, index) => {
    CATEGORY_LABELS[id] = name;
    chartColors[id] = `var(--chart-custom-${(index % CUSTOM_COLORS) + 1})`;
  });
}

export const categoryColor = (category: TransactionCategory) =>
  chartColors[category] ?? `var(--chart-${category})`;

/** Every one that sorts an expense or an income. */
export const sortingCategories = () => [
  ...CATEGORIES_BY_TYPE.expense,
  ...CATEGORIES_BY_TYPE.income
];

/** Those of a type, and the one already chosen even if the foyer has deleted it since. */
export function categoryOptions(type: TransactionType, chosen: TransactionCategory) {
  const options = CATEGORIES_BY_TYPE[type];
  return options.includes(chosen) ? options : [...options, chosen];
}

export interface Transaction {
  id: string;
  foyerId: string;
  recordedByUserId: string;
  accountId: AccountId;
  toAccountId: AccountId;
  type: TransactionType;
  category: TransactionCategory;
  amountCents: number;
  date: string;
  note: string | null;
  verified: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Set when this "Épargne" expense has a matching automatic contribution (FR-003). */
  linkedGoalEntryId: string | null;
  receipt: { fileName: string; contentType: string; createdAt: string } | null;
}

export interface TransactionFilters {
  type?: TransactionType;
  category?: TransactionCategory;
  /** "principal" for the main one. */
  account?: string;
  /** Who recorded it. */
  member?: string;
  dateFrom?: string;
  dateTo?: string;
  verified?: boolean;
  /** Matches the note, the name of the category, or the exact amount. */
  q?: string;
  limit?: number;
  offset?: number;
}

export interface TransactionInput {
  /** Absent for a foyer that only has the main account. */
  accountId?: AccountId;
  toAccountId?: AccountId;
  type: TransactionType;
  category: TransactionCategory;
  amountCents: number;
  date: string;
  note?: string;
}

function toQuery(filters: TransactionFilters) {
  const params = new URLSearchParams();
  if (filters.type) params.set("type", filters.type);
  if (filters.category) params.set("category", filters.category);
  if (filters.account) params.set("account", filters.account);
  if (filters.member) params.set("member", filters.member);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.verified != null) params.set("verified", String(filters.verified));
  if (filters.q) params.set("q", filters.q);
  if (filters.limit != null) params.set("limit", String(filters.limit));
  if (filters.offset != null) params.set("offset", String(filters.offset));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export type TransactionCountFilters = Omit<TransactionFilters, "limit" | "offset">;

/** Of every transaction matching the filters, however many are loaded. */
export interface TransactionTotals {
  count: number;
  incomeCents: number;
  expenseCents: number;
}

export const transactionsApi = {
  /** Use `recordTransaction` (pendingTransactions.ts), which also works offline. */
  record: (foyerId: string, input: TransactionInput & { id?: string }) =>
    apiClient.post<Transaction>(`/foyers/${foyerId}/transactions`, input),

  list: (foyerId: string, filters: TransactionFilters = {}) =>
    apiClient.get<Transaction[]>(`/foyers/${foyerId}/transactions${toQuery(filters)}`),

  /** Those already given, the latest first; the same one may have been sorted in two categories. */
  labels: (foyerId: string) =>
    apiClient.get<{ note: string; type: TransactionType; category: TransactionCategory }[]>(
      `/foyers/${foyerId}/transactions/labels`
    ),

  count: (foyerId: string, filters: TransactionCountFilters = {}) =>
    apiClient.get<TransactionTotals>(`/foyers/${foyerId}/transactions/count${toQuery(filters)}`),

  update: (
    foyerId: string,
    transactionId: string,
    changes: Partial<TransactionInput>,
    version: number
  ) =>
    apiClient.patch<Transaction>(`/foyers/${foyerId}/transactions/${transactionId}`, {
      ...changes,
      version
    }),

  remove: (foyerId: string, transactionId: string, version: number) =>
    apiClient.delete<void>(`/foyers/${foyerId}/transactions/${transactionId}?version=${version}`),

  setVerified: (foyerId: string, transactionId: string, verified: boolean, version: number) =>
    apiClient.patch<Transaction>(`/foyers/${foyerId}/transactions/${transactionId}/verified`, {
      verified,
      version
    })
};
