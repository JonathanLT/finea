import { useState } from "react";
import type { DailyProjection } from "../services/dashboardApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { formatCents, formatSignedCents, formatWholeAmount } from "../lib/currency.js";
import { formatDate, formatDayMonth } from "../lib/dates.js";
import { axisTicks } from "../lib/insights.js";
import { t } from "../lib/i18n.js";

/** The expected balance at the end of each day, and what moves it (047). */
export default function DailyChart({
  projection: { days, lowPoint },
  thresholdCents
}: {
  projection: DailyProjection;
  thresholdCents: number;
}) {
  const lowIndex = days.findIndex(({ date }) => date === lowPoint.date);
  const [selected, setSelected] = useState(lowIndex);
  const day = days[selected];

  const ticks = axisTicks([
    ...days.map((d) => d.balanceCents),
    lowPoint.amountCents,
    thresholdCents
  ]);
  const bottom = ticks[0];
  const top = ticks[ticks.length - 1];
  const y = (cents: number) => ((top - cents) / (top - bottom)) * 100;
  const width = 100 / days.length;
  const middle = (index: number) => (index + 0.5) * width;
  // Steps: the balance holds until something changes it, a slope would invent the days between.
  const line = days
    .map((d, i) => `${i ? "V" : "M0 "}${y(d.balanceCents)}H${(i + 1) * width}`)
    .join("");

  return (
    <div>
      <p className="font-medium">
        {lowPoint.projected
          ? t("Point bas estimé : {amount} le {date}", {
              amount: formatCents(lowPoint.amountCents),
              date: formatDate(lowPoint.date)
            })
          : t("Point bas : {amount}, votre solde d'aujourd'hui", {
              amount: formatCents(lowPoint.amountCents)
            })}
      </p>
      {thresholdCents > 0 && (
        <p className="mt-xs text-sm text-slate-blue">
          {t("Seuil d'alerte : {amount}", { amount: formatCents(thresholdCents) })}
        </p>
      )}

      <div className="ml-16 mt-xl">
        <div
          className="relative h-56"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const index = Math.floor(((e.clientX - box.left) / box.width) * days.length);
            setSelected(Math.min(Math.max(index, 0), days.length - 1));
          }}
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-line"
              style={{ top: `${y(tick)}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-md text-xs tabular-nums text-slate-blue">
                {formatWholeAmount(tick)}
              </span>
            </div>
          ))}
          <div
            className="absolute inset-y-0 bg-slate-blue/15"
            style={{ left: `${selected * width}%`, width: `${width}%` }}
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path d={`${line}V${y(0)}H0Z`} className="fill-champagne-dark" fillOpacity="0.1" />
            <path
              d={line}
              fill="none"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
              className="stroke-champagne-dark"
            />
          </svg>
          {thresholdCents > 0 && (
            <div
              className="absolute inset-x-0 border-t-2 border-dashed border-expense-text"
              style={{ top: `${y(thresholdCents)}%` }}
            >
              <span className="absolute bottom-full right-0 rounded-field bg-surface px-xs text-xs text-expense-text">
                {t("Seuil")}
              </span>
            </div>
          )}
          <span
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-2 ring-surface"
            style={{ left: `${middle(lowIndex)}%`, top: `${y(lowPoint.amountCents)}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={days.length - 1}
          value={selected}
          onChange={(e) => setSelected(Number(e.target.value))}
          aria-label={t("Jour affiché")}
          aria-valuetext={t("{date} : {amount}", {
            date: formatDate(day.date),
            amount: formatCents(day.balanceCents)
          })}
          className="mt-sm h-11 w-full cursor-pointer accent-primary"
        />
        <p className="flex justify-between text-xs text-slate-blue" aria-hidden="true">
          <span>{formatDayMonth(days[0].date)}</span>
          <span>{formatDayMonth(days[days.length - 1].date)}</span>
        </p>
      </div>

      {/* Announced, for whoever moves the slider without seeing it. */}
      <div aria-live="polite" className="mt-lg rounded-field bg-ivory p-lg text-sm">
        <DayDetails day={day} />
      </div>

      <details className="mt-lg text-sm">
        <summary className="cursor-pointer py-sm font-medium">{t("Voir tous les jours")}</summary>
        <ul className="divide-y divide-line">
          {days.map((d) => (
            <li key={d.date} className="py-md">
              <DayDetails day={d} />
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function DayDetails({ day }: { day: DailyProjection["days"][number] }) {
  return (
    <>
      <p className="flex justify-between gap-md font-semibold">
        <span>{formatDate(day.date)}</span>
        <span className="whitespace-nowrap tabular-nums">{formatCents(day.balanceCents)}</span>
      </p>
      {day.movements.length === 0 && day.estimatedCents === 0 ? (
        <p className="mt-xs text-slate-blue">{t("Aucun mouvement prévu.")}</p>
      ) : (
        <ul>
          {day.movements.map(({ category, note, effectCents }, i) => (
            <li key={i} className="mt-xs flex justify-between gap-md">
              <span className="name min-w-0">{note || CATEGORY_LABELS[category]}</span>
              <span className="whitespace-nowrap tabular-nums">
                {formatSignedCents(effectCents)}
              </span>
            </li>
          ))}
          {day.estimatedCents !== 0 && (
            <li className="mt-xs flex justify-between gap-md italic text-slate-blue">
              <span>{t("Dépenses courantes estimées")}</span>
              <span className="whitespace-nowrap tabular-nums">
                {formatSignedCents(-day.estimatedCents)}
              </span>
            </li>
          )}
        </ul>
      )}
    </>
  );
}
