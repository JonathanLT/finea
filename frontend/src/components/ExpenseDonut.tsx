import { useState } from "react";
import { formatCents, formatPercent, formatWholeAmount } from "../lib/currency.js";
import type { CategoryShare } from "../lib/insights.js";
import { CATEGORY_LABELS, categoryColor } from "../services/transactionsApi.js";
import { t } from "../lib/i18n.js";
import ExpensesLink from "./ExpensesLink.js";

interface Props {
  shares: CategoryShare[];
  dateFrom: string;
  dateTo: string;
  member?: string;
  periodLabel: string;
  showAmounts?: boolean;
}

export default function ExpenseDonut({
  shares,
  dateFrom,
  dateTo,
  member,
  periodLabel,
  showAmounts = false
}: Props) {
  const [hovered, setHovered] = useState<CategoryShare | null>(null);

  if (shares.length === 0) {
    return (
      <p className="py-2xl text-center text-sm text-slate-blue">
        {t("Aucune dépense enregistrée sur cette période.")}
      </p>
    );
  }

  const total = shares.reduce((sum, s) => sum + s.amountCents, 0);
  const gap = shares.length > 1 ? 0.8 : 0;
  let start = 0;

  return (
    <div className="flex flex-wrap items-center justify-center gap-xl">
      <div className="relative h-48 w-48 shrink-0" onPointerLeave={() => setHovered(null)}>
        <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
          {shares.map((share) => {
            const offset = -start;
            start += share.percent;
            return (
              <circle
                key={share.category}
                cx="50"
                cy="50"
                r="42"
                fill="none"
                pathLength="100"
                stroke={categoryColor(share.category)}
                strokeWidth="16"
                strokeDasharray={`${Math.max(share.percent - gap, 0.2)} 100`}
                strokeDashoffset={offset}
                opacity={hovered && hovered.category !== share.category ? 0.4 : 1}
                pointerEvents="visibleStroke"
                onPointerEnter={() => setHovered(share)}
              />
            );
          })}
        </svg>
        <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums">
            {formatWholeAmount(hovered?.amountCents ?? total)}
          </span>
          <span className="text-sm">
            {hovered ? CATEGORY_LABELS[hovered.category] : periodLabel}
          </span>
        </p>
      </div>
      <ul className="min-w-fit flex-1">
        {shares.map((share) => (
          <li
            key={share.category}
            onPointerEnter={() => setHovered(share)}
            onPointerLeave={() => setHovered(null)}
          >
            <ExpensesLink
              category={share.category}
              dateFrom={dateFrom}
              dateTo={dateTo}
              member={member}
              className="-mx-sm flex items-center gap-md rounded-field px-sm py-1.5 text-sm hover:bg-soft-gray/50"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: categoryColor(share.category) }}
              />
              <span className="flex-1">{CATEGORY_LABELS[share.category]}</span>
              <span className={showAmounts ? "tabular-nums text-slate-blue" : "sr-only"}>
                {formatCents(share.amountCents)}
              </span>
              <span className="w-12 whitespace-nowrap text-right font-semibold tabular-nums">
                {formatPercent(Math.round(share.percent))}
              </span>
            </ExpensesLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
