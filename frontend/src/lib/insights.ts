import type { CategoryTotal, MonthlyOverview } from "../services/dashboardApi.js";
import type { RecurringFrequency, RecurringRule } from "../services/recurringRulesApi.js";
import type { SavingsGoal } from "../services/savingsGoalsApi.js";
import { CATEGORIES_BY_TYPE, type TransactionType } from "../services/transactionsApi.js";
import { isoDay } from "./dates.js";

export interface CategoryShare extends CategoryTotal {
  percent: number;
}

/**
 * Each category's part of the expenses, in the fixed category order so colors never move; those that
 * the foyer deleted since come last.
 */
export function categoryShares(totals: CategoryTotal[]): CategoryShare[] {
  const total = totals.reduce((sum, { amountCents }) => sum + amountCents, 0);
  const rank = ({ category }: CategoryTotal) => CATEGORIES_BY_TYPE.expense.indexOf(category) >>> 0; // -1 becomes the largest
  return [...totals]
    .sort((a, b) => rank(a) - rank(b))
    .map((t) => ({ ...t, percent: (t.amountCents / total) * 100 }));
}

/** What everyday spending should still cost. A copy kept offline by an older version has none. */
export function everydayCents({ everydaySpending = [] }: MonthlyOverview): number {
  return everydaySpending.reduce((sum, { estimatedCents }) => sum + estimatedCents, 0);
}

/** What the month leaves once recorded, upcoming and everyday movements are counted. */
export function monthRemainderCents(overview: MonthlyOverview): number {
  return overview.upcomingOccurrences.reduce(
    (sum, o) => {
      // Moved to another account, but not spent.
      if (o.type === "transfer") return sum;
      return sum + (o.type === "income" ? o.amountCents : -o.amountCents);
    },
    overview.recordedIncomeCents - overview.recordedExpenseCents - everydayCents(overview)
  );
}

const TIMES_A_YEAR: Record<RecurringFrequency, number> = { weekly: 52, monthly: 12, yearly: 1 };

/** What the rules still running bring in and cost in an average month. */
export function monthlyAverages(rules: RecurringRule[]) {
  const average = (type: TransactionType) =>
    Math.round(
      rules
        .filter((rule) => rule.type === type && rule.nextOccurrenceDate)
        .reduce((sum, rule) => sum + rule.amountCents * TIMES_A_YEAR[rule.frequency], 0) / 12
    );
  return { incomeCents: average("income"), expenseCents: average("expense") };
}

/** What to set aside each month to reach the goal on time. Null without an amount and a date ahead. */
export function monthlyEffortCents(
  goal: Pick<SavingsGoal, "savedAmountCents" | "targetAmountCents" | "targetDate">
): number | null {
  const missing = (goal.targetAmountCents ?? 0) - goal.savedAmountCents;
  if (missing <= 0 || !goal.targetDate || goal.targetDate < isoDay()) return null;
  const monthNumber = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  return Math.ceil(missing / Math.max(1, monthNumber(goal.targetDate) - monthNumber(isoDay())));
}

/** Null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}

/**
 * How much of the change between two months BalanceChart's curve has drawn, `fraction` (0 to 1) of
 * the way along the axis. Solves its Bézier, whose control points are both halfway.
 */
export function curveShare(fraction: number): number {
  const u = Math.sinh(Math.asinh(4 * (fraction - 0.5)) / 3);
  return 0.5 + 1.5 * u - 2 * u ** 3;
}

/** Whole-unit axis values, in cents, that cover every balance and always include zero. */
export function axisTicks(values: number[]): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const rough = Math.max(max - min, 400) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((m) => m * magnitude >= rough)! * magnitude;
  const first = Math.floor(min / step);
  const last = Math.max(Math.ceil(max / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
