import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { CategoryBudget } from "../services/budgetsApi.js";
import type { ProjectedOccurrence } from "../services/dashboardApi.js";
import type { TransactionCategory } from "../services/transactionsApi.js";
import { formatCents } from "../lib/currency.js";
import { t } from "../lib/i18n.js";

interface Props {
  label: ReactNode;
  spentCents: number;
  budgetCents: number;
  /** Left by the months before (037): it can be spent too. */
  carriedCents?: number;
  /** What the recurring rules will still record this month. */
  upcomingCents: number;
}

/** Same thresholds as the alerts: the words tell the state, the bar only illustrates it. */
export default function BudgetMeter({
  label,
  spentCents,
  budgetCents: monthlyCents,
  carriedCents = 0,
  upcomingCents
}: Props) {
  const budgetCents = monthlyCents + carriedCents;
  const remaining = budgetCents - spentCents;
  const state =
    remaining < 0
      ? {
          text: t("Dépassé de {amount}", { amount: formatCents(-remaining) }),
          Icon: CircleAlert,
          tone: "text-expense-text",
          fill: "bg-expense-text"
        }
      : upcomingCents > remaining || spentCents * 10 >= budgetCents * 9
        ? {
            text:
              upcomingCents > remaining
                ? t("Sera dépassé de {amount}", { amount: formatCents(upcomingCents - remaining) })
                : t("Presque atteint : il reste {amount}", { amount: formatCents(remaining) }),
            Icon: TriangleAlert,
            tone: "text-warning-text",
            fill: "bg-champagne-dark"
          }
        : {
            text: t("Il reste {amount}", { amount: formatCents(remaining) }),
            Icon: CircleCheck,
            tone: "text-positive-text",
            fill: "bg-real-line"
          };

  return (
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-baseline justify-between gap-x-md text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-slate-blue">
          {t("{spent} sur {budget}", {
            spent: formatCents(spentCents),
            budget: formatCents(budgetCents)
          })}
        </span>
      </p>
      <div aria-hidden="true" className="my-sm flex h-2 overflow-hidden rounded-badge bg-soft-gray">
        <div
          className={`rounded-badge ${state.fill}`}
          style={{ width: `${Math.min(100, (spentCents / budgetCents) * 100)}%` }}
        />
        <div
          className={`opacity-40 ${state.fill}`}
          style={{ width: `${(upcomingCents / budgetCents) * 100}%` }}
        />
      </div>
      <p className="flex flex-wrap items-center justify-between gap-x-md text-xs font-medium">
        <span className={`flex items-center gap-xs ${state.tone}`}>
          <state.Icon size={14} aria-hidden="true" className="shrink-0" /> {state.text}
        </span>
        {upcomingCents > 0 && (
          <span className="tabular-nums text-slate-blue">
            {t("À venir : {amount}", { amount: formatCents(upcomingCents) })}
          </span>
        )}
      </p>
      {carriedCents > 0 && (
        <p className="mt-xs text-xs tabular-nums text-slate-blue">
          {t("Dont {amount} restés des mois précédents", { amount: formatCents(carriedCents) })}
        </p>
      )}
    </div>
  );
}

export type DefinedBudget = CategoryBudget & { budgetCents: number };
export const isDefined = (budget: CategoryBudget): budget is DefinedBudget =>
  budget.budgetCents !== null;

/** What the occurrences still to come will take from these categories. */
export const upcomingIn = (occurrences: ProjectedOccurrence[], categories: TransactionCategory[]) =>
  occurrences
    .filter(({ category }) => categories.includes(category))
    .reduce((total, { amountCents }) => total + amountCents, 0);
