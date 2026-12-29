import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeftRight, Plus } from "lucide-react";
import {
  transactionsApi,
  CATEGORIES_BY_TYPE,
  CATEGORY_LABELS,
  sortingCategories,
  type Transaction,
  type TransactionCategory,
  type TransactionTotals,
  type TransactionType
} from "../services/transactionsApi.js";
import { accountName, accountOptions, hasAccounts } from "../services/accountsApi.js";
import { pendingTransactions, sentTransactions } from "../services/pendingTransactions.js";
import { errorMessage } from "../services/apiClient.js";
import { formatCents } from "../lib/currency.js";
import { formatMonthLabel } from "../lib/dates.js";
import { useStore } from "../lib/store.js";
import { useFoyer } from "../components/AppLayout.js";
import EmptyState from "../components/EmptyState.js";
import MemberSelect from "../components/MemberSelect.js";
import PageHeader from "../components/PageHeader.js";
import PendingTransactions from "../components/PendingTransactions.js";
import RecordDialog from "../components/RecordDialog.js";
import SelectionBar from "../components/SelectionBar.js";
import TransactionRow from "../components/TransactionRow.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

const COPY = {
  all: {
    title: t("Transactions"),
    subtitle: t("Retrouvez tous les mouvements de votre foyer."),
    action: t("Nouvelle transaction"),
    modal: t("Ajouter une transaction"),
    count: "{count} transaction|{count} transactions"
  },
  income: {
    title: t("Revenus"),
    subtitle: t("Tout ce qui entre dans le budget du foyer."),
    action: t("Nouveau revenu"),
    modal: t("Enregistrer un revenu"),
    count: "{count} revenu|{count} revenus"
  },
  expense: {
    title: t("Dépenses"),
    subtitle: t("Tout ce qui sort du budget du foyer."),
    action: t("Nouvelle dépense"),
    modal: t("Ajouter une dépense"),
    count: "{count} dépense|{count} dépenses"
  }
} as const;

// A foyer's history only grows (recurring rules keep adding to it forever), so the list is
// paginated rather than fetched and rendered whole — the main cause of slow-feeling loads
// for a long-lived foyer (research 2026-12-24).
const PAGE_SIZE = 50;

/** Keeps the order of the list, newest first. */
function byMonth(items: Transaction[]) {
  const months = new Map<string, Transaction[]>();
  for (const tx of items) {
    const month = tx.date.slice(0, 7);
    const rows = months.get(month);
    if (rows) rows.push(tx);
    else months.set(month, [tx]);
  }
  return [...months];
}

/** Every transaction, or only one type for the "Revenus" and "Dépenses" pages. */
export default function TransactionsList({ only }: { only?: "income" | "expense" }) {
  const { me, foyer, members } = useFoyer();
  const copy = COPY[only ?? "all"];

  // Filters live in the URL so the search bar and other pages can link to a filtered list.
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const type = only ?? ((params.get("type") || undefined) as TransactionType | undefined);
  const category = (params.get("category") || undefined) as TransactionCategory | undefined;
  // A link may ask for a category that the foyer has deleted since.
  const offeredCategories = [
    ...new Set([
      ...(only ? CATEGORIES_BY_TYPE[only] : sortingCategories()),
      ...(category ? [category] : [])
    ])
  ];
  const account = params.get("account") || undefined;
  const member = params.get("member") || undefined;
  const dateFrom = params.get("dateFrom") || undefined;
  const dateTo = params.get("dateTo") || undefined;
  const verified = params.get("verified") === "false" ? false : undefined;

  // The text filter now hits the server (it used to just filter whatever was already
  // fetched), so it's debounced to avoid a request per keystroke.
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(id);
  }, [query]);

  const [items, setItems] = useState<Transaction[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [totals, setTotals] = useState<TransactionTotals | null>(null);
  /** Ids of the ticked rows; null while not selecting (043). */
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);
  // From the loaded rows: their version is the latest, and one that leaves the list is dropped.
  const selected = items?.filter((tx) => selectedIds?.has(tx.id)) ?? [];

  const filters = {
    type,
    category,
    account,
    member,
    dateFrom,
    dateTo,
    verified,
    q: debouncedQuery || undefined
  };

  /** Fetches one extra row beyond `limit` to learn whether there's a next page, with no `total` count query. */
  function fetchPage(offset: number, limit = PAGE_SIZE) {
    return transactionsApi.list(foyer.id, { ...filters, limit: limit + 1, offset });
  }

  /** The exact count and totals matching the current filters, across the whole foyer history (FR-002). */
  function fetchTotals() {
    return transactionsApi.count(foyer.id, filters);
  }

  // Bumped whenever the list is fetched anew, so that a page requested before that is dropped.
  const generation = useRef(0);

  function applyPage(page: Transaction[], limit: number, append: boolean) {
    setHasMore(page.length > limit);
    const visible = page.slice(0, limit);
    setItems((current) => (append && current ? [...current, ...visible] : visible));
  }

  useEffect(() => {
    let stale = false;
    generation.current++;
    setError(null);
    setItems(null);
    setTotals(null);
    // Nothing out of sight can be changed.
    setSelectedIds((current) => current && new Set());
    fetchPage(0)
      .then((page) => !stale && applyPage(page, PAGE_SIZE, false))
      .catch((err) => !stale && setError(errorMessage(err)));
    // Left out (not 0, not an error) if this fails, so a secondary figure never shows a wrong value.
    fetchTotals()
      .then((found) => !stale && setTotals(found))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foyer.id, type, category, account, member, dateFrom, dateTo, verified, debouncedQuery]);

  function loadMore() {
    if (!items) return;
    const requested = generation.current;
    setError(null);
    setLoadingMore(true);
    fetchPage(items.length)
      .then((page) => requested === generation.current && applyPage(page, PAGE_SIZE, true))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoadingMore(false));
  }

  /** Everything that matches the filters, shown whole so that the member sees what is selected. */
  async function selectAll() {
    if (!items) return;
    let all = items;
    if (hasMore) {
      const requested = ++generation.current;
      setError(null);
      // Also keeps the next page from being asked for meanwhile.
      setLoadingMore(true);
      try {
        all = await transactionsApi.list(foyer.id, filters);
      } catch (err) {
        return setError(errorMessage(err));
      } finally {
        setLoadingMore(false);
      }
      if (requested !== generation.current) return;
      applyPage(all, all.length, false);
    }
    setSelectedIds(new Set(all.map((tx) => tx.id)));
  }

  function select(id: string, checked: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  // Infinite scroll: auto-load the next page as soon as the "Charger plus" button scrolls into view.
  // After a failure, only the button tries again: the view has not moved, so this would never stop.
  const loadMoreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hasMore || loadingMore || error) return;
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadMore();
    });
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loadingMore, error, items]);

  /** After adding/editing/deleting, re-fetch exactly as many rows as were already loaded, plus the totals. */
  async function reload() {
    const requested = ++generation.current;
    const loaded = Math.max(items?.length ?? 0, PAGE_SIZE);
    const [page, found] = await Promise.all([
      fetchPage(0, loaded),
      fetchTotals().catch(() => null)
    ]);
    // The filters have changed since: their own answer is on its way.
    if (requested !== generation.current) return;
    setError(null);
    applyPage(page, loaded, false);
    if (found) setTotals(found);
  }

  const pending = useStore(pendingTransactions).filter(
    (entry) =>
      entry.userId === me.id && entry.foyerId === foyer.id && (!only || entry.input.type === only)
  );
  const sent = useStore(sentTransactions);
  const sentAtFirst = useRef(sent);
  useEffect(() => {
    if (sent !== sentAtFirst.current) reload().catch((err) => setError(errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent]);

  function setFilter(name: string, value: string) {
    setParams(
      (current) => {
        if (value) current.set(name, value);
        else current.delete(name);
        return current;
      },
      { replace: true }
    );
  }

  /** After a successful change: a failed refresh is reported on the page, not as a refusal. */
  function refresh(message: string) {
    toast(message);
    return reload().catch((err) => setError(errorMessage(err)));
  }

  // Not `params.size`, which Safari 16 does not know.
  const hasFilters = params.toString() !== "";

  return (
    <>
      <PageHeader title={copy.title} subtitle={copy.subtitle}>
        <button type="button" onClick={() => setAdding(true)} className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {copy.action}
        </button>
      </PageHeader>

      <RecordDialog
        open={adding}
        title={copy.modal}
        defaultType={only}
        onClose={() => setAdding(false)}
      />

      <div className="grid grid-cols-2 items-end gap-sm md:flex md:flex-wrap">
        <label className="col-span-2 md:min-w-56 md:flex-1">
          <span className="field-label">{t("Rechercher")}</span>
          <input
            type="search"
            placeholder={t("Libellé, catégorie ou montant")}
            value={query}
            onChange={(e) => setFilter("q", e.target.value)}
            className="field"
          />
        </label>
        {!only && (
          <label>
            <span className="field-label">{t("Type")}</span>
            <select
              value={type ?? ""}
              onChange={(e) => setFilter("type", e.target.value)}
              className="field"
            >
              <option value="">{t("Tous")}</option>
              <option value="expense">{t("Dépense")}</option>
              <option value="income">{t("Revenu")}</option>
              {hasAccounts() && <option value="transfer">{t("Virement")}</option>}
            </select>
          </label>
        )}
        <label className={only ? "col-span-2" : ""}>
          <span className="field-label">{t("Catégorie")}</span>
          <select
            value={category ?? ""}
            onChange={(e) => setFilter("category", e.target.value)}
            className="field"
          >
            <option value="">{t("Toutes")}</option>
            {offeredCategories.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        {hasAccounts() && (
          <label className={members.length > 1 ? "" : "col-span-2"}>
            <span className="field-label">{t("Compte")}</span>
            <select
              value={account ?? ""}
              onChange={(e) => setFilter("account", e.target.value)}
              className="field"
            >
              <option value="">{t("Tous")}</option>
              {accountOptions(account ?? null, true).map((id) => (
                <option key={id} value={id ?? "principal"}>
                  {accountName(id)}
                </option>
              ))}
            </select>
          </label>
        )}
        <MemberSelect
          value={member}
          onChange={(userId) => setFilter("member", userId)}
          className={hasAccounts() ? "" : "col-span-2"}
        />
        <label>
          <span className="field-label">{t("Du")}</span>
          <input
            type="date"
            value={dateFrom ?? ""}
            onChange={(e) => setFilter("dateFrom", e.target.value)}
            className="field"
          />
        </label>
        <label>
          <span className="field-label">{t("Au")}</span>
          <input
            type="date"
            value={dateTo ?? ""}
            onChange={(e) => setFilter("dateTo", e.target.value)}
            className="field"
          />
        </label>
      </div>

      <PendingTransactions entries={pending} />

      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}

      <div className="mt-xs flex min-h-11 flex-wrap items-center gap-x-lg text-sm text-slate-blue">
        <label className="flex min-h-11 items-center gap-sm">
          <input
            type="checkbox"
            checked={verified === false}
            onChange={(e) => setFilter("verified", e.target.checked ? "false" : "")}
            className="h-5 w-5 accent-primary"
          />
          {t("À vérifier seulement")}
        </label>
        {!selectedIds && items && items.length > 0 && (
          <button type="button" onClick={() => setSelectedIds(new Set())} className="link min-h-11">
            {t("Sélectionner")}
          </button>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => setParams({}, { replace: true })}
            className="link min-h-11"
          >
            {t("Effacer les filtres")}
          </button>
        )}
        {totals && (
          <>
            <span className="w-full sm:ml-auto sm:w-auto">
              {t(copy.count, { count: totals.count })}
            </span>
            {totals.incomeCents > 0 && (
              <span>{t("Revenus : {amount}", { amount: formatCents(totals.incomeCents) })}</span>
            )}
            {totals.expenseCents > 0 && (
              <span>{t("Dépenses : {amount}", { amount: formatCents(totals.expenseCents) })}</span>
            )}
          </>
        )}
      </div>

      {selectedIds && (
        <SelectionBar
          selected={selected}
          allSelected={!hasMore && selected.length > 0 && selected.length === items?.length}
          loading={!items || loadingMore}
          onSelectAll={selectAll}
          onSelect={(ids) => setSelectedIds(new Set(ids))}
          onClose={() => setSelectedIds(null)}
        />
      )}

      {!items ? (
        !error && <p className="mt-lg text-slate-blue">{t("Chargement des transactions…")}</p>
      ) : items.length > 0 ? (
        <>
          {byMonth(items).map(([month, rows]) => (
            <section key={month} aria-labelledby={`month-${month}`} className="mt-lg">
              <h2
                id={`month-${month}`}
                className="mb-sm text-sm font-semibold first-letter:uppercase"
              >
                {formatMonthLabel(month)}
              </h2>
              <ul className="card divide-y divide-line">
                {rows.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    onEdit={(id, changes, version) =>
                      transactionsApi
                        .update(foyer.id, id, changes, version)
                        .then(() => refresh(t("Modifications enregistrées")))
                    }
                    onDelete={(id, version) =>
                      transactionsApi
                        .remove(foyer.id, id, version)
                        .then(() => refresh(t("Transaction supprimée")))
                    }
                    onToggleVerified={(id, verified, version) => {
                      setError(null);
                      transactionsApi
                        .setVerified(foyer.id, id, verified, version)
                        .then(() =>
                          refresh(verified ? t("Transaction vérifiée") : t("Vérification retirée"))
                        )
                        .catch((err) => setError(errorMessage(err)));
                    }}
                    onReceiptChange={refresh}
                    selection={
                      selectedIds
                        ? {
                            checked: selectedIds.has(tx.id),
                            onChange: (checked) => select(tx.id, checked)
                          }
                        : undefined
                    }
                  />
                ))}
              </ul>
            </section>
          ))}
          {hasMore && (
            <div ref={loadMoreRef} className="mt-lg flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="btn btn-secondary"
              >
                {loadingMore ? t("Chargement…") : t("Charger plus")}
              </button>
            </div>
          )}
        </>
      ) : hasFilters ? (
        <p role="status" className="card mt-lg p-2xl text-center text-sm text-slate-blue">
          {t("Aucune transaction ne correspond à ces filtres.")}
        </p>
      ) : (
        <div className="mt-lg">
          <EmptyState
            Icon={ArrowLeftRight}
            title={t("Aucune transaction pour l'instant.")}
            hint={t(
              "Enregistrez vos dépenses et vos revenus au fur et à mesure : votre solde se met à jour tout seul."
            )}
          />
        </div>
      )}
    </>
  );
}
