import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, Lightbulb } from "lucide-react";
import { dashboardApi, type CategoryTotal, type MonthlyTotals } from "../services/dashboardApi.js";
import { CATEGORY_LABELS, categoryColor } from "../services/transactionsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { formatCents, formatPercent } from "../lib/currency.js";
import { currentMonth, isoDay, monthBounds, shiftMonth } from "../lib/dates.js";
import { categoryShares, percentChange, type CategoryShare } from "../lib/insights.js";
import { displayName } from "../lib/people.js";
import { usePeriod } from "../lib/useMonth.js";
import { useFoyer } from "../components/AppLayout.js";
import ExpenseDonut from "../components/ExpenseDonut.js";
import IncomeExpenseChart from "../components/IncomeExpenseChart.js";
import MemberSelect from "../components/MemberSelect.js";
import PageHeader from "../components/PageHeader.js";
import PeriodToggle from "../components/PeriodToggle.js";
import { t } from "../lib/i18n.js";

/** With its period and member: another one may be asked for, and even fail to load, meanwhile. */
interface Data {
  months: number;
  dateFrom: string;
  member: string | undefined;
  range: MonthlyTotals[];
  totals: CategoryTotal[];
  /** Over the same number of months just before, stopped at the same day of the month. */
  previous: CategoryTotal[];
}

export default function AnalysesPage() {
  const { foyer, members } = useFoyer();
  const [months, setMonths] = usePeriod();
  const [params, setParams] = useSearchParams();
  const member = params.get("member") || undefined;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dateTo = isoDay();

  useEffect(() => {
    let stale = false;
    setError(null);
    const dateFrom = `${shiftMonth(currentMonth(), 1 - months)}-01`;
    const month = shiftMonth(currentMonth(), -months);
    const sameDay = `${month}-${dateTo.slice(8)}`;
    const { end } = monthBounds(month);
    Promise.all([
      dashboardApi.monthlyTotals(foyer.id, currentMonth(), months, member),
      dashboardApi.expensesByCategory(foyer.id, dateFrom, dateTo, member),
      dashboardApi.expensesByCategory(
        foyer.id,
        `${shiftMonth(month, 1 - months)}-01`,
        sameDay < end ? sameDay : end,
        member
      )
    ])
      .then(
        ([range, totals, previous]) =>
          !stale && setData({ months, member, dateFrom, range, totals, previous })
      )
      .catch((err) => !stale && setError(errorMessage(err)));
    return () => {
      stale = true;
    };
  }, [foyer.id, months, member, dateTo]);

  const shares = categoryShares(data?.totals ?? []);
  const ranked = [...shares].sort((a, b) => b.amountCents - a.amountCents);
  const top = ranked[0];
  const person = data?.member && members.find(({ userId }) => userId === data.member);
  const periodLabel =
    data?.months === 12 ? t("sur 1 an") : t("sur {count} mois", { count: data?.months ?? months });

  return (
    <>
      <PageHeader
        title={t("Analyse de vos dépenses")}
        subtitle={t("Découvrez où va votre argent.")}
      >
        <PeriodToggle months={months} onChange={setMonths} />
      </PageHeader>

      <MemberSelect
        value={member}
        onChange={(userId) => setParams(userId ? { member: userId } : {}, { replace: true })}
        className="mb-lg block max-w-xs"
      />

      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-slate-blue">{t("Chargement de l'analyse…")}</p>}

      {data && (
        <div
          className={`grid grid-cols-1 gap-lg ${top ? "lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]" : ""}`}
        >
          <section aria-label={t("Répartition des dépenses")} className="card p-xl">
            <ExpenseDonut
              shares={shares}
              dateFrom={data.dateFrom}
              dateTo={dateTo}
              member={data.member}
              periodLabel={periodLabel}
              showAmounts
            />
          </section>
          {top && (
            <section className="flex flex-col items-start rounded-card bg-champagne-soft p-xl">
              <h2 className="flex items-center gap-md text-lg font-semibold">
                <Lightbulb
                  size={32}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="text-champagne-dark"
                />{" "}
                {t("À retenir")}
              </h2>
              <p className="my-xl leading-relaxed">
                {t(
                  person
                    ? "La catégorie {category} représente {percent} des dépenses enregistrées par {name} {period}."
                    : "La catégorie {category} représente {percent} de vos dépenses {period}.",
                  {
                    category: CATEGORY_LABELS[top.category],
                    percent: formatPercent(Math.round(top.percent)),
                    period: periodLabel,
                    name: person ? displayName(person) : ""
                  }
                )}
              </p>
              <Link
                to={`/foyers/${foyer.id}/expenses?${new URLSearchParams({ category: top.category, dateFrom: data.dateFrom, dateTo, ...(data.member && { member: data.member }) })}`}
                className="btn btn-gold mt-auto self-center"
              >
                {t("Voir le détail")} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          )}

          <section className="card flex flex-col p-xl">
            <h2 className="mb-md text-lg font-semibold">{t("Revenus et dépenses")}</h2>
            <IncomeExpenseChart months={data.range} />
          </section>
          {top && (
            <section className="card p-xl">
              <h2 className="text-lg font-semibold">{t("Évolution par catégorie")}</h2>
              <p className="mb-lg mt-xs text-sm text-slate-blue">
                {t("Par rapport aux {count} mois précédents", { count: data.months })}
              </p>
              <ul className="flex flex-col gap-lg">
                {ranked.map((share) => (
                  <CategoryTrend
                    key={share.category}
                    share={share}
                    largestCents={top.amountCents}
                    previousCents={
                      data.previous.find((p) => p.category === share.category)?.amountCents ?? 0
                    }
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}

interface TrendProps {
  share: CategoryShare;
  largestCents: number;
  previousCents: number;
}

function CategoryTrend({ share, largestCents, previousCents }: TrendProps) {
  const change = percentChange(share.amountCents, previousCents);
  const Arrow = change !== null && change < 0 ? ArrowDown : ArrowUp;
  return (
    <li className="text-sm">
      <p className="flex flex-wrap items-baseline justify-between gap-x-md">
        <span className="font-medium">{CATEGORY_LABELS[share.category]}</span>
        <span className="tabular-nums">{formatCents(share.amountCents)}</span>
      </p>
      <div
        aria-hidden="true"
        className="my-xs h-2 rounded-r"
        style={{
          width: `${(share.amountCents / largestCents) * 100}%`,
          backgroundColor: categoryColor(share.category)
        }}
      />
      <p className="flex items-center gap-xs text-xs text-slate-blue">
        {change === null ? (
          t("Rien sur la période précédente")
        ) : (
          <>
            {change !== 0 && <Arrow size={14} aria-hidden="true" />}
            {t("{change}, contre {amount}", {
              change: formatPercent(change, true),
              amount: formatCents(previousCents)
            })}
          </>
        )}
      </p>
    </li>
  );
}
