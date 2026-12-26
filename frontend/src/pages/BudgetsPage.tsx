import { useCallback, useEffect, useRef, useState } from "react";
import { budgetsApi, type CategoryBudget } from "../services/budgetsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { dashboardApi, type ProjectedOccurrence } from "../services/dashboardApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import {
  centsFromInput,
  currencySymbol,
  formatCents,
  formatWholeAmount,
  smallestAmount
} from "../lib/currency.js";
import { currentMonth, isoDay, monthBounds, shiftMonth, shortMonth } from "../lib/dates.js";
import { t } from "../lib/i18n.js";
import { useMonth } from "../lib/useMonth.js";
import { useSubmit } from "../lib/useSubmit.js";
import { useFoyer } from "../components/AppLayout.js";
import BudgetMeter, { isDefined, upcomingIn } from "../components/BudgetMeter.js";
import CategoryIcon from "../components/CategoryIcon.js";
import ExpensesLink from "../components/ExpensesLink.js";
import Modal from "../components/Modal.js";
import MonthNavigator from "../components/MonthNavigator.js";
import PageHeader from "../components/PageHeader.js";
import { toast } from "../components/Toaster.js";

export default function BudgetsPage() {
  const { foyer } = useFoyer();
  const [month, setMonth] = useMonth();
  const [budgets, setBudgets] = useState<CategoryBudget[] | null>(null);
  const [upcoming, setUpcoming] = useState<ProjectedOccurrence[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [edited, setEdited] = useState<CategoryBudget | null>(null);

  // Bumped at each load, to drop the late answer for a month that is no longer shown.
  const latest = useRef(0);
  const load = useCallback(() => {
    const request = ++latest.current;
    return Promise.all([budgetsApi.list(foyer.id, month), dashboardApi.get(foyer.id, month)]).then(
      ([list, { upcomingOccurrences }]) => {
        if (request !== latest.current) return;
        setBudgets(list);
        setUpcoming(upcomingOccurrences);
        setError(null);
      },
      (err) => {
        if (request !== latest.current) return;
        // What is on screen belongs to another month, or is out of date.
        setBudgets(null);
        setError(errorMessage(err));
      }
    );
  }, [foyer.id, month]);
  useEffect(() => void load(), [load]);

  const isPast = month < currentMonth();
  const { start, end } = monthBounds(month);
  const label = ({ category }: CategoryBudget) => (
    <ExpensesLink
      category={category}
      dateFrom={start}
      dateTo={end}
      className="-my-sm inline-flex items-center gap-xs py-sm hover:underline"
    >
      {CATEGORY_LABELS[category]}
    </ExpensesLink>
  );
  const defined = budgets?.filter(isDefined) ?? [];
  const sum = (amounts: number[]) => amounts.reduce((total, cents) => total + cents, 0);
  const total = {
    spentCents: sum(defined.map((b) => b.spentCents)),
    budgetCents: sum(defined.map((b) => b.budgetCents)),
    carriedCents: sum(defined.map((b) => b.carriedCents ?? 0)),
    upcomingCents: upcomingIn(
      upcoming,
      defined.map((b) => b.category)
    )
  };
  const freeCents = total.budgetCents + total.carriedCents - total.spentCents - total.upcomingCents;
  const daysLeft = Number(end.slice(8)) - Number(isoDay().slice(8)) + 1;

  return (
    <>
      <PageHeader
        title={t("Budgets")}
        subtitle={t("Fixez ce que vous souhaitez dépenser chaque mois, catégorie par catégorie.")}
      />
      <MonthNavigator month={month} onChange={setMonth} />
      {error && (
        <p role="alert" className="mt-lg text-sm text-expense-text">
          {error}
        </p>
      )}
      {!budgets && !error && <p className="mt-lg text-slate-blue">{t("Chargement…")}</p>}

      {budgets && (
        <div className="mt-lg grid grid-cols-1 items-start gap-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ul className="card divide-y divide-line px-lg sm:px-xl">
            {budgets.map((budget) => (
              <li key={budget.category} className="flex items-center gap-md py-lg sm:gap-lg">
                <CategoryIcon category={budget.category} />
                {isDefined(budget) ? (
                  <BudgetMeter
                    {...budget}
                    label={label(budget)}
                    upcomingCents={upcomingIn(upcoming, [budget.category])}
                  />
                ) : (
                  <p className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium">{label(budget)}</span>
                    <span className="text-slate-blue">
                      {t("{amount} dépensés, sans budget défini", {
                        amount: formatCents(budget.spentCents)
                      })}
                    </span>
                  </p>
                )}
                {!isPast && (
                  <button
                    type="button"
                    onClick={() => setEdited(budget)}
                    aria-label={t("Budget {category} : {action}", {
                      category: CATEGORY_LABELS[budget.category],
                      action: isDefined(budget) ? t("Modifier") : t("Définir")
                    })}
                    className="btn btn-secondary"
                  >
                    {isDefined(budget) ? t("Modifier") : t("Définir")}
                  </button>
                )}
              </li>
            ))}
          </ul>

          <section className="card p-xl">
            <h2 className="mb-lg text-lg font-semibold">{t("Ensemble du mois")}</h2>
            {defined.length > 0 ? (
              <>
                <BudgetMeter label={t("Toutes les catégories budgétées")} {...total} />
                {month === currentMonth() && freeCents > 0 && (
                  <p className="mt-lg text-sm">
                    {t(
                      "D'ici la fin du mois, vous pouvez y dépenser {amount} par jour, récurrences déduites.",
                      { amount: formatCents(Math.floor(freeCents / daysLeft)) }
                    )}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-blue">
                {t("Définissez un premier budget pour suivre ce qu'il vous reste à dépenser.")}
              </p>
            )}
            <p className="mt-lg border-t border-line pt-lg text-sm text-slate-blue">
              {isPast
                ? t("Ce mois est terminé : il garde les budgets qu'il avait.")
                : t(
                    "Un budget se renouvelle chaque mois. Une alerte s'affiche à 90 %, puis en cas de dépassement."
                  )}
            </p>
          </section>
        </div>
      )}

      <Modal
        open={edited !== null}
        title={edited ? t("Budget {category}", { category: CATEGORY_LABELS[edited.category] }) : ""}
        onClose={() => setEdited(null)}
      >
        {edited && (
          <BudgetForm
            foyerId={foyer.id}
            budget={edited}
            onDone={(message) => {
              setEdited(null);
              return load().then(() => toast(message));
            }}
            onCancel={() => setEdited(null)}
          />
        )}
      </Modal>
    </>
  );
}

interface FormProps {
  foyerId: string;
  budget: CategoryBudget;
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

function BudgetForm({ foyerId, budget, onDone, onCancel }: FormProps) {
  const [amount, setAmount] = useState(
    budget.budgetCents === null ? "" : String(budget.budgetCents / 100)
  );
  const [carryOver, setCarryOver] = useState(budget.carryOver ?? false);
  const { error, pending, handleSubmit } = useSubmit(() =>
    budgetsApi
      .set(foyerId, budget.category, centsFromInput(amount), carryOver)
      .then(() => onDone(t("Budget enregistré")))
  );
  const removal = useSubmit(() =>
    budgetsApi.remove(foyerId, budget.category).then(() => onDone(t("Budget supprimé")))
  );
  const refusal = error ?? removal.error;

  return (
    <>
      <form id="budget" onSubmit={handleSubmit}>
        <label>
          <span className="field-label">
            {t("Montant par mois ({symbol})", { symbol: currencySymbol() })}
          </span>
          <input
            type="number"
            inputMode="decimal"
            required
            min={smallestAmount()}
            step={smallestAmount()}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="field"
          />
        </label>
        <p className="mt-sm text-xs text-slate-blue">
          {t("À partir de ce mois-ci : les mois passés gardent leur budget.")}
        </p>
        <label className="mt-md flex items-start gap-md text-sm">
          <input
            type="checkbox"
            checked={carryOver}
            onChange={(e) => setCarryOver(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            <span className="block font-medium">{t("Reporter ce qui reste")}</span>
            <span className="text-slate-blue">
              {t(
                "Ce qui n'est pas dépensé s'ajoute au mois suivant. Un dépassement n'est pas reporté."
              )}
            </span>
          </span>
        </label>
      </form>
      <PastSpending foyerId={foyerId} category={budget.category} />
      {refusal && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {refusal}
        </p>
      )}
      <div className="mt-lg flex flex-wrap items-center gap-sm">
        {budget.budgetCents !== null && (
          <form onSubmit={removal.handleSubmit} className="mr-auto">
            <button
              type="submit"
              disabled={removal.pending}
              className="btn btn-secondary text-expense-text"
            >
              {t("Supprimer le budget")}
            </button>
          </form>
        )}
        <button type="button" onClick={onCancel} className="btn btn-secondary ml-auto">
          {t("Annuler")}
        </button>
        <button type="submit" form="budget" disabled={pending} className="btn btn-primary">
          {t("Enregistrer")}
        </button>
      </div>
    </>
  );
}

/** What the last three months spent, to help choose the amount. */
function PastSpending({ foyerId, category }: { foyerId: string; category: string }) {
  const [months, setMonths] = useState<
    { month: string; spentCents: number; budgetCents: number | null }[]
  >([]);

  useEffect(() => {
    let stale = false;
    const past = [-3, -2, -1].map((delta) => shiftMonth(currentMonth(), delta));
    Promise.all(past.map((month) => budgetsApi.list(foyerId, month))).then(
      (lists) =>
        !stale &&
        setMonths(
          lists.map((list, i) => {
            const then = list.find((budget) => budget.category === category);
            return {
              month: past[i],
              spentCents: then?.spentCents ?? 0,
              budgetCents: then?.budgetCents ?? null
            };
          })
        ),
      // The amount can be chosen without it.
      () => undefined
    );
    return () => {
      stale = true;
    };
  }, [foyerId, category]);

  if (!months.some(({ spentCents }) => spentCents > 0)) return null;
  return (
    <div className="mt-lg">
      <p className="text-sm text-slate-blue">{t("Dépensé ces derniers mois")}</p>
      <dl className="mt-xs grid grid-cols-3 gap-sm text-center">
        {months.map(({ month, spentCents, budgetCents }) => (
          <div key={month} className="rounded-field bg-ivory p-sm">
            <dt className="text-xs text-slate-blue">{shortMonth(month)}</dt>
            <dd className="text-sm font-medium tabular-nums">{formatWholeAmount(spentCents)}</dd>
            {budgetCents !== null && (
              <dd className="text-xs tabular-nums text-slate-blue">
                {t("sur {amount}", { amount: formatWholeAmount(budgetCents) })}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </div>
  );
}
