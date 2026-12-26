import { useState } from "react";
import type { MonthlyTotals } from "../services/dashboardApi.js";
import { formatCents, formatSignedCents, formatWholeAmount } from "../lib/currency.js";
import { formatMonthLabel, shortMonth } from "../lib/dates.js";
import { t } from "../lib/i18n.js";
import { axisTicks } from "../lib/insights.js";

const SERIES = [
  { label: t("Revenus"), key: "recordedIncomeCents", color: "var(--chart-income)" },
  { label: t("Dépenses"), key: "recordedExpenseCents", color: "var(--chart-expense)" }
] as const;

/**
 * What came in and went out each month, oldest first. Recorded amounts only, never projected.
 * Fills the height its flex container leaves.
 */
export default function IncomeExpenseChart({ months }: { months: MonthlyTotals[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const ticks = axisTicks(months.flatMap((m) => SERIES.map(({ key }) => m[key])));
  const top = ticks[ticks.length - 1];
  const step = 100 / months.length;
  // Changing the period can shorten the series while a month is hovered.
  const active = hovered === null ? undefined : months[hovered];
  const activeX = ((hovered ?? 0) + 0.5) * step;

  return (
    <figure aria-label={t("Revenus et dépenses par mois")} className="flex flex-1 flex-col">
      <div className="ml-16 flex flex-1 flex-col pb-2xl pt-lg">
        <div className="relative min-h-44 flex-1" onPointerLeave={() => setHovered(null)}>
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-line"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-md text-xs tabular-nums text-slate-blue">
                {formatWholeAmount(tick)}
              </span>
            </div>
          ))}
          {months.map((m, i) => (
            <div
              key={m.month}
              className="absolute inset-y-0"
              style={{ left: `${i * step}%`, width: `${step}%` }}
            >
              <span
                aria-hidden="true"
                className={`flex h-full items-end justify-center gap-0.5 transition-opacity duration-150 ${
                  active && active !== m ? "opacity-50" : ""
                }`}
              >
                {SERIES.map(({ key, color }) => (
                  <span
                    key={key}
                    className="w-[36%] max-w-6 rounded-t"
                    style={{ height: `${(m[key] / top) * 100}%`, backgroundColor: color }}
                  />
                ))}
              </span>
              <button
                type="button"
                aria-label={t("{month} : {income} de revenus, {expense} de dépenses", {
                  month: formatMonthLabel(m.month),
                  income: formatCents(m.recordedIncomeCents),
                  expense: formatCents(m.recordedExpenseCents)
                })}
                onPointerEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                className="absolute inset-0 rounded-field"
              />
              <span
                aria-hidden="true"
                className={`absolute left-1/2 top-full -translate-x-1/2 pt-sm text-xs text-slate-blue ${
                  months.length > 7 && (months.length - 1 - i) % 2 ? "hidden 2xl:block" : ""
                }`}
              >
                {shortMonth(m.month)}
              </span>
            </div>
          ))}
          {active && (
            <dl
              aria-hidden="true"
              className="pointer-events-none absolute z-10 grid grid-cols-[auto_auto] gap-x-md gap-y-xs whitespace-nowrap rounded-field border border-line bg-surface px-md py-sm text-xs shadow-card"
              style={{ left: `${activeX}%`, top: 0, transform: `translateX(-${activeX}%)` }}
            >
              <dt className="col-span-2 font-semibold first-letter:uppercase">
                {formatMonthLabel(active.month)}
              </dt>
              {SERIES.map(({ key, label }) => (
                <div key={key} className="contents">
                  <dt className="text-slate-blue">{label}</dt>
                  <dd className="text-right tabular-nums">{formatCents(active[key])}</dd>
                </div>
              ))}
              <dt className="text-slate-blue">{t("Différence")}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatSignedCents(active.recordedIncomeCents - active.recordedExpenseCents)}
              </dd>
            </dl>
          )}
        </div>
      </div>
      <figcaption className="flex flex-wrap justify-center gap-x-xl gap-y-xs text-xs text-slate-blue">
        {SERIES.map(({ key, label, color }) => (
          <span key={key} className="flex items-center gap-sm">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} /> {label}
          </span>
        ))}
        {!months[months.length - 1].isPastMonth && (
          <span>{t("Mois en cours : montants déjà enregistrés.")}</span>
        )}
      </figcaption>
    </figure>
  );
}
