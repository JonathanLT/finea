import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleCheck, Info } from "lucide-react";
import {
  dashboardApi,
  type DailyProjection,
  type MonthlyOverview
} from "../services/dashboardApi.js";
import { errorMessage } from "../services/apiClient.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { formatCents, formatSignedCents } from "../lib/currency.js";
import {
  currentMonth,
  formatDate,
  formatMonthLabel,
  shiftMonth,
  shortMonth
} from "../lib/dates.js";
import { everydayCents } from "../lib/insights.js";
import { usePeriod } from "../lib/useMonth.js";
import { useFoyer } from "../components/AppLayout.js";
import BalanceChart from "../components/BalanceChart.js";
import DailyChart from "../components/DailyChart.js";
import CategoryIcon from "../components/CategoryIcon.js";
import PageHeader from "../components/PageHeader.js";
import PeriodToggle from "../components/PeriodToggle.js";
import { t } from "../lib/i18n.js";

export default function ProjectionsPage() {
  const { foyer } = useFoyer();
  const [months, setMonths] = usePeriod();
  const [range, setRange] = useState<MonthlyOverview[] | null>(null);
  const [daily, setDaily] = useState<DailyProjection | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    setError(null);
    Promise.all([
      dashboardApi.getRange(foyer.id, shiftMonth(currentMonth(), months - 1), months),
      // A copy kept offline by an older version has none: the rest of the page does without it.
      dashboardApi.daily(foyer.id).catch(() => null)
    ])
      .then(([range, daily]) => {
        if (stale) return;
        setRange(range);
        setDaily(daily);
      })
      .catch((err) => !stale && setError(errorMessage(err)));
    return () => {
      stale = true;
    };
  }, [foyer.id, months]);

  // The dashboard links to #daily, which the browser looks for before the page is rendered.
  const loaded = daily !== null;
  useEffect(() => {
    if (loaded && window.location.hash === "#daily") {
      document.getElementById("daily")?.scrollIntoView();
    }
  }, [loaded]);

  const last = range?.[range.length - 1];
  const change = last ? last.endOfMonthBalanceCents - last.currentBalanceCents : 0;
  const planned = range?.some((o) => o.upcomingOccurrences.length > 0);
  const moving = planned || (last !== undefined && everydayCents(last) > 0);
  const thresholdCents = foyer.alertThresholdCents ?? 0;
  const low = daily && daily.lowPoint.amountCents < thresholdCents ? daily.lowPoint : null;
  // A month that ends or dips too low raises an alert: nothing here may say otherwise (026 FR-016,
  // 047 FR-011).
  const endsWell = range !== null && range[0].endOfMonthBalanceCents >= 0;
  const onTrack = moving && change >= 0 && endsWell && !low;
  const MessageIcon = onTrack ? CircleCheck : Info;

  return (
    <>
      <PageHeader
        title={t("Vos projections")}
        subtitle={t("Anticipez votre budget sur les prochains mois.")}
      >
        <PeriodToggle months={months} onChange={setMonths} />
      </PageHeader>

      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}
      {!range && !error && <p className="text-slate-blue">{t("Calcul de vos projections…")}</p>}

      {range && last && (
        <div className="grid grid-cols-1 items-start gap-lg lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
          <section className="card p-xl">
            <BalanceChart
              points={[
                {
                  label: t("Auj."),
                  fullLabel: t("Aujourd'hui"),
                  amountCents: last.currentBalanceCents,
                  projected: false
                },
                ...range.map((o) => ({
                  label: shortMonth(o.month),
                  fullLabel: t("Fin {month}", { month: formatMonthLabel(o.month) }),
                  amountCents: o.endOfMonthBalanceCents,
                  projected: o.endOfMonthBalanceIsProjected
                }))
              ]}
            />
          </section>
          <section className="card flex flex-col gap-lg p-xl">
            <h2 className="text-lg font-semibold">{t("Résumé de la projection")}</h2>
            <dl className="flex flex-col gap-md">
              <div className="rounded-field bg-ivory p-lg">
                <dt className="text-sm">
                  {t("Solde estimé fin {month}", { month: formatMonthLabel(last.month) })}
                </dt>
                <dd className="mt-xs text-2xl font-semibold tabular-nums">
                  {formatCents(last.endOfMonthBalanceCents)}
                </dd>
              </div>
              <div className="rounded-field bg-ivory p-lg">
                <dt className="text-sm">{t("Variation par rapport à aujourd'hui")}</dt>
                <dd
                  className={`mt-xs text-xl font-semibold tabular-nums ${
                    change < 0 ? "text-expense-text" : "text-positive-text"
                  }`}
                >
                  {formatSignedCents(change)}
                </dd>
              </div>
            </dl>
            <p
              className={`flex items-center gap-md rounded-field p-lg text-sm ${
                onTrack ? "bg-tint-green" : "bg-champagne-soft"
              }`}
            >
              <MessageIcon
                size={24}
                aria-hidden="true"
                className={`shrink-0 ${onTrack ? "text-positive-text" : "text-champagne-dark"}`}
              />
              {!moving
                ? t("Aucune échéance n'est prévue sur cette période : votre solde ne bouge pas.")
                : onTrack
                  ? t("Votre budget reste sur une bonne trajectoire.")
                  : change >= 0
                    ? endsWell && low
                      ? t(
                          "Votre solde remonte sur la période, mais son point bas est de {amount} le {date}.",
                          { amount: formatCents(low.amountCents), date: formatDate(low.date) }
                        )
                      : t(
                          "Votre solde remonte sur la période, mais ce mois-ci devrait finir en négatif."
                        )
                    : t("Vos dépenses prévues dépassent vos revenus prévus sur la période.")}
            </p>
            {moving && (
              <p className="text-xs text-slate-blue">
                {t(
                  "Estimation calculée à partir de vos récurrences et de vos dépenses habituelles."
                )}
              </p>
            )}
            {!planned && (
              <Link to={`/foyers/${foyer.id}/recurring-rules`} className="link self-start">
                {t("Ajoutez vos récurrences")}
              </Link>
            )}
          </section>
          {daily && (
            <section
              id="daily"
              aria-labelledby="daily-title"
              className="card scroll-mt-lg p-xl lg:col-span-2"
            >
              <h2 id="daily-title" className="mb-lg text-lg font-semibold">
                {t("Votre solde jour par jour")}
              </h2>
              {/* A new day shifts the days: the one selected must not point past the last. */}
              <DailyChart
                key={daily.days[0].date}
                projection={daily}
                thresholdCents={thresholdCents}
              />
            </section>
          )}
          <Breakdown foyerId={foyer.id} range={range} last={last} />
        </div>
      )}
    </>
  );
}

/** Where the last balance of the period comes from: its lines add up to it (026 FR-009, FR-010). */
function Breakdown({
  foyerId,
  range,
  last
}: {
  foyerId: string;
  range: MonthlyOverview[];
  last: MonthlyOverview;
}) {
  const { everydaySpending = [], currentBalanceCents, endOfMonthBalanceCents } = last;
  const everyday = everydayCents(last);
  const withoutEveryday = endOfMonthBalanceCents + everyday;
  const estimated = everydaySpending.length > 0;
  // To or from the savings accounts: neither expenses nor income.
  const transfers = range
    .flatMap((o) => o.upcomingOccurrences)
    .reduce((sum, o) => (o.type === "transfer" ? sum + (o.effectCents ?? 0) : sum), 0);
  const lines = [
    [t("Solde actuel"), formatCents(currentBalanceCents)],
    [t("Déjà prévu"), formatSignedCents(withoutEveryday - currentBalanceCents - transfers)],
    ...(transfers !== 0
      ? [[t("Virements avec vos comptes d'épargne"), formatSignedCents(transfers)]]
      : []),
    ...(estimated ? [[t("Dépenses courantes estimées"), formatSignedCents(-everyday)]] : [])
  ];
  return (
    <section className="card p-xl lg:col-span-2">
      <h2 className="mb-lg text-lg font-semibold">{t("Comment ce solde est calculé")}</h2>
      <div className="grid grid-cols-1 items-start gap-xl lg:grid-cols-2">
        <div>
          <dl className="text-sm">
            {lines.map(([label, amount]) => (
              <div key={label} className="flex justify-between gap-md py-sm">
                <dt>{label}</dt>
                <dd className="whitespace-nowrap tabular-nums">{amount}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-md border-t border-line py-sm font-semibold">
              <dt>{t("Solde estimé fin {month}", { month: formatMonthLabel(last.month) })}</dt>
              <dd className="whitespace-nowrap tabular-nums">
                {formatCents(endOfMonthBalanceCents)}
              </dd>
            </div>
          </dl>
          <p className="mt-sm text-sm text-slate-blue">
            {estimated
              ? t("Sans les dépenses courantes : {amount}", {
                  amount: formatCents(withoutEveryday)
                })
              : t("Seuls les mouvements déjà prévus sont comptés.")}
          </p>
        </div>
        <div>
          {estimated ? (
            <ul className="divide-y divide-line">
              {everydaySpending.map(({ category, source, referenceCents, estimatedCents }) => (
                <li key={category} className="flex items-center gap-md py-sm text-sm">
                  <CategoryIcon category={category} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{CATEGORY_LABELS[category]}</span>
                    <span className="block text-xs text-slate-blue">
                      {t(
                        source === "budget"
                          ? "{amount} par mois, votre budget"
                          : "{amount} par mois, d'après vos derniers mois",
                        { amount: formatCents(referenceCents) }
                      )}
                    </span>
                  </span>
                  <span className="whitespace-nowrap font-medium tabular-nums">
                    {formatSignedCents(-estimatedCents)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">
              {t("Définissez un budget pour estimer aussi vos dépenses courantes.")}
            </p>
          )}
          <Link to={`/foyers/${foyerId}/budgets`} className="link mt-md">
            {t("Ajuster mes budgets")}
          </Link>
        </div>
      </div>
    </section>
  );
}
