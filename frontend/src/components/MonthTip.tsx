import { useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { formatWholeAmount } from "../lib/currency.js";
import { monthRemainderCents } from "../lib/insights.js";
import type { MonthlyOverview } from "../services/dashboardApi.js";
import { t } from "../lib/i18n.js";

/** Dismissible one-line reading of the current month. */
export default function MonthTip({ overview }: { overview: MonthlyOverview }) {
  const [dismissed, setDismissed] = useState(false);
  const isEmpty =
    !overview.recordedIncomeCents &&
    !overview.recordedExpenseCents &&
    overview.upcomingOccurrences.length === 0;
  if (dismissed || isEmpty) return null;

  const remainder = monthRemainderCents(overview);
  return (
    <div className="flex items-center gap-lg rounded-card bg-champagne-soft px-lg py-md">
      <Lightbulb
        size={30}
        strokeWidth={1.5}
        aria-hidden="true"
        className="shrink-0 text-champagne-dark"
      />
      <div className="text-sm">
        <p className="font-semibold">
          {remainder >= 0
            ? t("Votre budget est sur la bonne voie !")
            : t("Un mois un peu plus chargé")}
        </p>
        <p>
          {remainder >= 0
            ? t(
                "Il devrait vous rester {amount} ce mois-ci, échéances et dépenses habituelles comprises.",
                {
                  amount: formatWholeAmount(remainder)
                }
              )
            : t("Vos dépenses prévues dépassent vos revenus de {amount} ce mois-ci.", {
                amount: formatWholeAmount(-remainder)
              })}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t("Masquer ce conseil")}
        className="-mr-sm flex h-11 w-11 shrink-0 items-center justify-center rounded-btn hover:bg-tint-gold"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
