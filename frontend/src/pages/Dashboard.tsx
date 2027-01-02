import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  ChartColumn,
  ChartNoAxesCombined,
  ChartPie,
  Clock,
  Gauge,
  History,
  Pencil,
  Plus,
  TrendingUp,
  Wallet
} from "lucide-react";
import { activityApi, type ActivityEntry } from "../services/activityApi.js";
import { alertsApi, type Alert, type LowPoint } from "../services/alertsApi.js";
import { budgetsApi, type CategoryBudget } from "../services/budgetsApi.js";
import {
  dashboardApi,
  type AccountBalance,
  type CategoryTotal,
  type MonthlyOverview
} from "../services/dashboardApi.js";
import { recurringRulesApi, type RecurringRule } from "../services/recurringRulesApi.js";
import { CATEGORY_LABELS, transactionsApi, type Transaction } from "../services/transactionsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { sentTransactions } from "../services/pendingTransactions.js";
import { formatCents, formatPercent, formatSignedCents } from "../lib/currency.js";
import {
  currentMonth,
  formatDate,
  formatDayMonth,
  formatDayRange,
  formatMonthLabel,
  isoDay,
  monthBefore,
  monthBounds,
  shortMonth
} from "../lib/dates.js";
import { categoryShares, everydayCents, percentChange } from "../lib/insights.js";
import { formatMovement, MOVEMENT_TONES } from "../lib/movements.js";
import { useStore } from "../lib/store.js";
import { useMonth, usePeriod } from "../lib/useMonth.js";
import AccountBalances from "../components/AccountBalances.js";
import ActivityList from "../components/ActivityList.js";
import AlertList from "../components/AlertList.js";
import { useFoyer } from "../components/AppLayout.js";
import BalanceChart from "../components/BalanceChart.js";
import BalanceDialog from "../components/BalanceDialog.js";
import BudgetMeter, { isDefined, upcomingIn } from "../components/BudgetMeter.js";
import CategoryIcon from "../components/CategoryIcon.js";
import ExpenseDonut from "../components/ExpenseDonut.js";
import ExpensesLink from "../components/ExpensesLink.js";
import FirstSteps from "../components/FirstSteps.js";
import IncomeExpenseChart from "../components/IncomeExpenseChart.js";
import MonthNavigator from "../components/MonthNavigator.js";
import MonthTip from "../components/MonthTip.js";
import PageHeader from "../components/PageHeader.js";
import PeriodToggle from "../components/PeriodToggle.js";
import RecordDialog from "../components/RecordDialog.js";
import StatCard from "../components/StatCard.js";
import { t } from "../lib/i18n.js";

interface Data {
  /** Months up to the viewed one, oldest first. */
  range: MonthlyOverview[];
  /** The 4 most recent transactions, regardless of the viewed month. */
  latest: Transaction[];
  /** What was recorded over the days that the viewed month is compared with. */
  before: { dateFrom: string; dateTo: string; incomeCents: number; expenseCents: number };
  /** The viewed month's. */
  totals: CategoryTotal[];
  budgets: CategoryBudget[];
  rules: RecurringRule[];
  /** Today's, whatever the viewed month. */
  alerts: Alert[];
  lowPoint?: LowPoint & { belowThreshold: boolean };
  activity: ActivityEntry[];
}

export default function Dashboard() {
  const { me, foyer } = useFoyer();
  const [month, setMonth] = useMonth();
  const [months, setMonths] = usePeriod();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [adjusting, setAdjusting] = useState<AccountBalance | null>(null);
  const sent = useStore(sentTransactions);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError(null);
    const { start, end } = monthBounds(month);
    const { start: dateFrom, end: dateTo } = monthBefore(month);
    Promise.all([
      dashboardApi.getRange(foyer.id, month, months),
      transactionsApi.count(foyer.id, { dateFrom, dateTo }),
      // Bounded on purpose (research 2026-12-24): a long-lived foyer's full history can run
      // to thousands of rows, and this widget only ever shows the latest 4.
      transactionsApi.list(foyer.id, { dateTo: isoDay(), limit: 4 }),
      dashboardApi.expensesByCategory(foyer.id, start, end),
      budgetsApi.list(foyer.id, month),
      recurringRulesApi.list(foyer.id),
      alertsApi.get(foyer.id),
      activityApi.list(foyer.id)
    ])
      .then(
        ([range, before, latest, totals, budgets, rules, { alerts, lowPoint }, activity]) =>
          !stale &&
          setData({
            range,
            before: { ...before, dateFrom, dateTo },
            latest,
            totals,
            budgets,
            rules,
            alerts,
            lowPoint,
            activity: activity.entries.slice(0, 3)
          })
      )
      .catch((err) => !stale && setError(errorMessage(err)))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [foyer.id, month, months, sent]);

  const greeting = me.firstName ? t("Bonjour {name} !", { name: me.firstName }) : t("Bonjour !");
  if (!data) {
    return (
      <>
        <PageHeader
          title={greeting}
          tab={t("Tableau de bord")}
          subtitle={t("Voici un aperçu de votre situation financière.")}
        />
        {error ? (
          <p role="alert" className="text-sm text-expense-text">
            {error}
          </p>
        ) : (
          <p className="text-slate-blue">{t("Chargement du tableau de bord…")}</p>
        )}
      </>
    );
  }

  const overview = data.range[data.range.length - 1];
  const previous = data.range[data.range.length - 2];
  // Everything below describes the loaded month, which lags `month` while a new one loads.
  const isCurrentMonth = overview.month === currentMonth();
  const monthLabel = formatMonthLabel(overview.month);
  const thisMonthIndex = data.range.findIndex((o) => o.month === currentMonth());
  const dayOf = (date: string) => Number(date.slice(8));
  const { start: dateFrom, end: dateTo } = monthBounds(overview.month);
  const latest = data.latest;
  const shares = categoryShares(data.totals);
  const budgets = data.budgets.filter(isDefined);
  const ruleNotes = new Map(data.rules.map((r) => [r.id, r.note]));
  const thisMonth = overview.upcomingOccurrences;
  // At the end of a month nothing is left: the first ones of the next month then matter more.
  const occurrences =
    thisMonth.length > 0 || !isCurrentMonth
      ? thisMonth
      : data.rules
          .flatMap(({ id, nextOccurrenceDate, ...rule }) =>
            nextOccurrenceDate ? { ...rule, recurringRuleId: id, date: nextOccurrenceDate } : []
          )
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 3);

  const accounts = overview.accounts ?? [];
  const main = accounts.find(({ id }) => id === null) ?? {
    id: null,
    balanceCents: overview.currentBalanceCents
  };

  const tone = (value: number) => (value < 0 ? "text-expense-text" : "text-positive-text");
  const sinceLastMonth = overview.currentBalanceCents - previous.endOfMonthBalanceCents;
  const everyday = everydayCents(overview);
  const untilMonthEnd = overview.endOfMonthBalanceCents - overview.currentBalanceCents;

  /** What a total of the month says next to the one before; `better` is 1 when more is good news. */
  function versus(cents: number, previousCents: number, better: 1 | -1) {
    if (overview.month > currentMonth()) return { note: t("à ce jour") };
    const value = percentChange(cents, previousCents);
    const period = formatDayRange(data!.before.dateFrom, data!.before.dateTo);
    if (value === null) {
      return {
        note: isCurrentMonth ? t("{period} : rien", { period }) : t("Rien le mois précédent")
      };
    }
    return {
      change: { value, label: formatPercent(value, true), tone: tone(better * value) },
      note: isCurrentMonth ? t("vs. {period}", { period }) : t("vs. mois précédent")
    };
  }

  return (
    <div
      className={`transition-opacity duration-150 ${loading ? "opacity-60" : ""}`}
      aria-busy={loading}
    >
      <PageHeader
        title={greeting}
        tab={t("Tableau de bord")}
        subtitle={
          isCurrentMonth
            ? t("Voici un aperçu de votre situation financière ce mois-ci.")
            : t("Voici un aperçu de votre situation financière en {month}.", { month: monthLabel })
        }
      >
        {/* "On track" would contradict an alert below. */}
        {isCurrentMonth &&
          overview.endOfMonthBalanceCents >= 0 &&
          !data.alerts.some(({ severity }) => severity === "danger") &&
          !data.lowPoint?.belowThreshold && <MonthTip overview={overview} />}
        <button type="button" onClick={() => setAdding(true)} className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {t("Nouvelle transaction")}
        </button>
      </PageHeader>
      <RecordDialog
        open={adding}
        title={t("Ajouter une transaction")}
        onClose={() => setAdding(false)}
      />
      <BalanceDialog account={adjusting} onClose={() => setAdjusting(null)} />

      {error && (
        <p role="alert" className="mb-lg text-sm text-expense-text">
          {error}
        </p>
      )}

      {data.rules.length === 0 && latest.length < 4 && (
        <FirstSteps onSetBalance={() => setAdjusting(main)} />
      )}

      {data.alerts.length > 0 && (
        <section aria-labelledby="alerts" className="card mb-lg p-lg">
          <h2 id="alerts" className="mb-sm font-semibold">
            {t("À surveiller")}
          </h2>
          <AlertList alerts={data.alerts} />
        </section>
      )}

      <MonthNavigator month={month} onChange={setMonth} />

      <div className="mt-lg grid grid-cols-1 gap-lg sm:grid-cols-2 min-[1400px]:grid-cols-4">
        <StatCard
          label={t("Solde actuel")}
          amountCents={overview.currentBalanceCents}
          Icon={Wallet}
          tint="bg-tint-blue text-ink"
          change={
            isCurrentMonth
              ? {
                  value: sinceLastMonth,
                  label: formatSignedCents(sinceLastMonth),
                  tone: tone(sinceLastMonth)
                }
              : undefined
          }
          note={
            isCurrentMonth
              ? t("vs. {period}", { period: formatDayMonth(monthBounds(previous.month).end) })
              : t("à ce jour")
          }
          action={
            // With several accounts, each has its own below.
            accounts.length === 0 && (
              <button
                type="button"
                onClick={() => setAdjusting(main)}
                title={t("Ajuster le solde")}
                aria-label={t("Ajuster le solde")}
                className="absolute right-sm top-sm flex h-9 w-9 items-center justify-center rounded-btn text-slate-blue hover:bg-ivory hover:text-ink"
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            )
          }
        />
        <StatCard
          label={t("Revenus du mois")}
          amountCents={overview.recordedIncomeCents}
          Icon={ArrowDown}
          tint="bg-tint-green text-positive-text"
          {...versus(overview.recordedIncomeCents, data.before.incomeCents, 1)}
        />
        <StatCard
          label={t("Dépenses du mois")}
          amountCents={overview.recordedExpenseCents}
          Icon={ArrowUp}
          tint="bg-tint-red text-expense-text"
          {...versus(overview.recordedExpenseCents, data.before.expenseCents, -1)}
        />
        <StatCard
          label={overview.isPastMonth ? t("Solde réel en fin de mois") : t("Solde prévisionnel")}
          amountCents={overview.endOfMonthBalanceCents}
          Icon={CalendarDays}
          tint="bg-tint-gold text-champagne-dark"
          change={
            overview.isPastMonth
              ? undefined
              : {
                  value: untilMonthEnd,
                  label: formatSignedCents(untilMonthEnd),
                  tone: tone(untilMonthEnd)
                }
          }
          note={overview.isPastMonth ? t("fin {month}", { month: monthLabel }) : t("estimés")}
        />
      </div>

      {accounts.length > 0 && <AccountBalances accounts={accounts} onAdjust={setAdjusting} />}

      <div className="mt-lg grid grid-cols-1 gap-lg xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="card flex flex-col p-xl">
          <div className="flex flex-wrap items-center justify-between gap-md">
            <h2 className="flex items-center gap-md text-lg font-semibold">
              <TrendingUp size={24} aria-hidden="true" /> {t("Évolution de votre solde")}
            </h2>
            <PeriodToggle months={months} onChange={setMonths} />
          </div>
          <BalanceChart
            points={data.range.map((o) => ({
              label: shortMonth(o.month),
              fullLabel: t("Fin {month}", { month: formatMonthLabel(o.month) }),
              amountCents: o.endOfMonthBalanceCents,
              projected: o.endOfMonthBalanceIsProjected
            }))}
            today={
              // The chart starts at the end of its first month: today must come after it.
              thisMonthIndex > 0
                ? {
                    position:
                      thisMonthIndex - 1 + dayOf(isoDay()) / dayOf(monthBounds(currentMonth()).end),
                    amountCents: overview.currentBalanceCents
                  }
                : undefined
            }
          />
        </section>
        <section className="card p-xl">
          <h2 className="mb-xl flex items-center gap-md text-lg font-semibold">
            <ChartPie size={24} aria-hidden="true" /> {t("Répartition des dépenses")}
          </h2>
          <ExpenseDonut
            shares={shares}
            dateFrom={dateFrom}
            dateTo={dateTo}
            periodLabel={isCurrentMonth ? t("ce mois-ci") : monthLabel}
          />
        </section>
      </div>

      <div className="mt-lg grid grid-cols-1 gap-lg md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card p-xl">
          <CardHeading
            title={t("Dernières transactions")}
            Icon={Clock}
            to={`/foyers/${foyer.id}/transactions`}
          />
          {latest.length === 0 ? (
            <p className="text-sm text-slate-blue">{t("Aucune transaction pour l'instant.")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {latest.map((tx) => (
                <li key={tx.id} className="flex items-center gap-md py-sm">
                  <CategoryIcon category={tx.category} />
                  <span className="min-w-0 flex-1">
                    <span className="name block text-sm">
                      {tx.note || CATEGORY_LABELS[tx.category]}
                    </span>
                    <span className="block text-xs text-slate-blue">{formatDate(tx.date)}</span>
                  </span>
                  <span
                    className={`whitespace-nowrap text-sm font-semibold tabular-nums ${
                      MOVEMENT_TONES[tx.type]
                    }`}
                  >
                    {formatMovement(tx)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-xl">
          <CardHeading
            title={t("Prochaines échéances")}
            Icon={CalendarDays}
            to={`/foyers/${foyer.id}/recurring-rules`}
          />
          {occurrences.length === 0 ? (
            <p className="text-sm text-slate-blue">
              {overview.isPastMonth
                ? t("Ce mois est terminé.")
                : t("Aucune échéance à venir pour ce mois.")}
            </p>
          ) : (
            <>
              <p className="text-xs text-slate-blue">
                {thisMonth.length > 0
                  ? t("Prévues, pas encore enregistrées")
                  : t("Rien d'autre ce mois-ci. Ensuite :")}
              </p>
              <ul
                tabIndex={0}
                aria-label={t("Prochaines échéances")}
                className="max-h-56 divide-y divide-line overflow-y-auto"
              >
                {occurrences.map((o) => (
                  <li
                    key={`${o.recurringRuleId}-${o.date}`}
                    className="flex items-center gap-md py-sm text-sm"
                  >
                    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-field bg-tint-blue leading-tight">
                      <span className="font-semibold">{Number(o.date.slice(8))}</span>
                      <span className="text-xs">{shortMonth(o.date)}</span>
                    </span>
                    <span className="name min-w-0 flex-1">
                      {ruleNotes.get(o.recurringRuleId) || CATEGORY_LABELS[o.category]}
                    </span>
                    <span className="whitespace-nowrap font-medium tabular-nums">
                      {formatMovement(o)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="relative flex flex-col items-start overflow-hidden rounded-card bg-night-blue p-xl text-white md:col-span-2 xl:col-span-1">
          <svg
            viewBox="0 0 200 160"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d="M120 160C130 110 165 120 175 90 183 66 190 60 200 56V160Z"
              fill="var(--wave)"
            />
            <path d="M120 0C130 30 170 12 200 34V0Z" className="fill-champagne" opacity="0.25" />
          </svg>
          <div className="relative flex flex-1 flex-col items-start">
            <ChartNoAxesCombined size={36} strokeWidth={1.5} aria-hidden="true" />
            <h2 className="mt-md font-medium">
              {overview.isPastMonth ? t("Votre solde réel") : t("Votre projection")}
            </h2>
            <p className="mt-xs text-3xl font-semibold tabular-nums">
              {formatCents(overview.endOfMonthBalanceCents)}
            </p>
            <p className="mt-xs text-sm">
              {isCurrentMonth
                ? t("de solde en fin de mois")
                : t("de solde fin {month}", { month: monthLabel })}
            </p>
            {everyday > 0 && (
              <p className="mt-xs text-sm">
                {t("dont {amount} de dépenses courantes estimées", {
                  amount: formatSignedCents(-everyday)
                })}
              </p>
            )}
            {isCurrentMonth && data.lowPoint && (
              <Link
                to={`/foyers/${foyer.id}/projections#daily`}
                className="mt-md inline-block py-sm text-sm font-medium underline focus-visible:outline-white"
              >
                {data.lowPoint.projected
                  ? t("Point bas estimé : {amount} le {date}", {
                      amount: formatCents(data.lowPoint.amountCents),
                      date: formatDate(data.lowPoint.date)
                    })
                  : t("Point bas : {amount}, votre solde d'aujourd'hui", {
                      amount: formatCents(data.lowPoint.amountCents)
                    })}
              </Link>
            )}
            <Link
              to={`/foyers/${foyer.id}/projections`}
              className="btn btn-gold mt-xl focus-visible:outline-white"
            >
              {t("Voir le détail")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-lg grid grid-cols-1 gap-lg md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card flex flex-col p-xl">
          <h2 className="mb-md flex items-center gap-md text-lg font-semibold">
            <ChartColumn size={24} aria-hidden="true" /> {t("Revenus et dépenses")}
          </h2>
          <IncomeExpenseChart months={data.range} />
        </section>

        <section className="card p-xl">
          <CardHeading title={t("Budgets")} Icon={Gauge} to={`/foyers/${foyer.id}/budgets`} />
          {budgets.length === 0 ? (
            <p className="text-sm text-slate-blue">
              {t("Définissez un premier budget pour suivre ce qu'il vous reste à dépenser.")}
            </p>
          ) : (
            <ul className="flex flex-col gap-lg">
              {budgets.map((budget) => (
                <li key={budget.category} className="flex">
                  <BudgetMeter
                    {...budget}
                    upcomingCents={upcomingIn(thisMonth, [budget.category])}
                    label={
                      <ExpensesLink
                        category={budget.category}
                        dateFrom={dateFrom}
                        dateTo={dateTo}
                        className="-my-sm inline-flex items-center gap-xs py-sm hover:underline"
                      >
                        {CATEGORY_LABELS[budget.category]}
                      </ExpensesLink>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-xl md:col-span-2 xl:col-span-1">
          <CardHeading
            title={t("Activité récente")}
            Icon={History}
            to={`/foyers/${foyer.id}/activity`}
          />
          {data.activity.length === 0 ? (
            <p className="text-sm text-slate-blue">
              {t("Les changements faits par les membres apparaîtront ici.")}
            </p>
          ) : (
            <ActivityList entries={data.activity} />
          )}
        </section>
      </div>
    </div>
  );
}

function CardHeading({ title, Icon, to }: { title: string; Icon: typeof Clock; to: string }) {
  return (
    <div className="mb-md flex flex-wrap items-center justify-between gap-sm">
      <h2 className="flex items-center gap-md text-lg font-semibold">
        <Icon size={24} aria-hidden="true" /> {title}
      </h2>
      <Link to={to} aria-label={t("Voir tout : {title}", { title })} className="link">
        {t("Voir tout")} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
