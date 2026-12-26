import { useState } from "react";
import { formatCents, formatWholeAmount } from "../lib/currency.js";
import { axisTicks } from "../lib/insights.js";
import { t } from "../lib/i18n.js";

export interface BalancePoint {
  /** Short axis label. */
  label: string;
  /** Full label for the tooltip and screen readers. */
  fullLabel: string;
  amountCents: number;
  projected: boolean;
}

/**
 * Balance over time: solid for recorded balances, dashed champagne for projections. Fills the
 * height its flex container leaves.
 */
export default function BalanceChart({ points }: { points: BalancePoint[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const ticks = axisTicks(points.map((p) => p.amountCents));
  const bottom = ticks[0];
  const top = ticks[ticks.length - 1];
  const y = (cents: number) => ((top - cents) / (top - bottom)) * 100;
  const step = 100 / (points.length - 1);
  const coords = points.map((p, i) => ({ ...p, x: i * step, y: y(p.amountCents) }));

  const curveTo = (i: number) => {
    const middle = (coords[i - 1].x + coords[i].x) / 2;
    return `C${middle} ${coords[i - 1].y} ${middle} ${coords[i].y} ${coords[i].x} ${coords[i].y}`;
  };
  const curve = coords
    .slice(1)
    .map((_, i) => curveTo(i + 1))
    .join("");
  // The last period change can shorten the series while a point is hovered.
  const activeIndex = Math.min(hovered ?? coords.length - 1, coords.length - 1);
  const active = coords[activeIndex];

  return (
    <figure aria-label={t("Évolution du solde")} className="flex flex-1 flex-col">
      <div className="ml-16 mr-lg flex flex-1 flex-col pb-2xl pt-3xl">
        <div className="relative min-h-52 flex-1" onPointerLeave={() => setHovered(null)}>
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
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d={`M0 ${coords[0].y}${curve}L100 ${y(0)}L0 ${y(0)}Z`}
              className="fill-real-line"
              fillOpacity="0.08"
            />
            {coords.slice(1).map((point, i) => (
              <path
                key={point.fullLabel}
                d={`M${coords[i].x} ${coords[i].y}${curveTo(i + 1)}`}
                fill="none"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                strokeDasharray={point.projected ? "7 5" : undefined}
                className={point.projected ? "stroke-champagne-dark" : "stroke-real-line"}
              />
            ))}
          </svg>
          <div
            className="absolute inset-y-0 border-l border-slate-blue/30"
            style={{ left: `${active.x}%` }}
          />
          {coords.map((point, i) => (
            <div key={point.fullLabel}>
              <span
                aria-hidden="true"
                className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface ${
                  point.projected ? "bg-champagne-dark" : "bg-real-line"
                }`}
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
              />
              <button
                type="button"
                aria-label={t(
                  point.projected
                    ? "{period} : {amount}, projection"
                    : "{period} : {amount}, solde réel",
                  { period: point.fullLabel, amount: formatCents(point.amountCents) }
                )}
                onPointerEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                className="absolute inset-y-0 -translate-x-1/2 rounded-field"
                style={{ left: `${point.x}%`, width: `${step}%` }}
              />
              <span
                aria-hidden="true"
                className={`absolute top-full -translate-x-1/2 pt-sm text-xs text-slate-blue ${
                  points.length > 7 && (points.length - 1 - i) % 2 ? "hidden sm:block" : ""
                }`}
                style={{ left: `${point.x}%` }}
              >
                {point.label}
              </span>
            </div>
          ))}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute whitespace-nowrap rounded-field border border-line bg-surface px-md py-xs text-sm shadow-card"
            style={{
              left: `${active.x}%`,
              top: `calc(${active.y}% - 12px)`,
              transform: `translate(-${active.x}%, -100%)`
            }}
          >
            <span className="font-semibold tabular-nums">{formatCents(active.amountCents)}</span>
            <span className="ml-sm text-xs text-slate-blue">
              {active.projected ? t("projeté") : t("réel")}
            </span>
          </div>
        </div>
      </div>
      <figcaption className="flex justify-center gap-xl text-xs text-slate-blue">
        <span className="flex items-center gap-sm">
          <span className="h-0.5 w-5 bg-real-line" /> {t("Solde réel")}
        </span>
        <span className="flex items-center gap-sm">
          <span className="w-5 border-t-2 border-dashed border-champagne-dark" /> {t("Projection")}
        </span>
      </figcaption>
    </figure>
  );
}
