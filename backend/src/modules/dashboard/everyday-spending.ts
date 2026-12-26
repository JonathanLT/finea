import { prisma } from "../../lib/prisma.js";
import { budgetsAt } from "../budgets/budget-history.js";
import { foyerCategories } from "../categories/categories.service.js";

const REFERENCE_MONTHS = 3;

export interface EverydaySpending {
  category: string;
  source: "budget" | "history";
  /** What the category costs in an ordinary month. */
  referenceCents: number;
  /** What it should still cost, on top of what is recorded or planned. */
  estimatedCents: number;
}

/** Cents spent in a category over a month, by `monthCategoryKey`. */
export type MonthlyCents = Map<string, number>;

export const monthCategoryKey = (month: string, category: string) => `${month}:${category}`;
export const monthOf = (date: Date) => date.toISOString().slice(0, 7);

export function addCents(cents: MonthlyCents, date: Date, category: string, amountCents: number) {
  const key = monthCategoryKey(monthOf(date), category);
  cents.set(key, (cents.get(key) ?? 0) + amountCents);
}

/** The middle value: a one-off expense must not raise the following months. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  if (sorted.length % 2 === 1) return sorted[middle];
  return sorted.length === 0 ? 0 : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/**
 * What each category should still cost from today to the end of `lastMonth` (026 FR-002 to FR-006).
 * Categories without a budget nor a usual amount are left out.
 */
export function estimateEverydaySpending({
  categories,
  today,
  lastMonth,
  firstDate,
  budgets,
  spent,
  upcoming
}: {
  /** Those that can have a budget. */
  categories: string[];
  today: Date;
  /** "YYYY-MM", the current month or a later one. */
  lastMonth: string;
  /** The foyer's first transaction: a month that started before it is not a whole one. */
  firstDate: Date | null;
  budgets: Map<string, number>;
  spent: MonthlyCents;
  /** Expected recurring expenses, not recorded yet. */
  upcoming: MonthlyCents;
}): EverydaySpending[] {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const references = Array.from(
    { length: REFERENCE_MONTHS },
    (_, i) => new Date(Date.UTC(year, month - 1 - i, 1))
  )
    .filter((start) => firstDate && start >= firstDate)
    .map(monthOf);

  return categories.flatMap((category) => {
    const inMonth = (cents: MonthlyCents, key: string) =>
      cents.get(monthCategoryKey(key, category)) ?? 0;
    const budget = budgets.get(category);
    const referenceCents = budget ?? median(references.map((key) => inMonth(spent, key)));
    if (referenceCents === 0) return [];

    let estimatedCents = 0;
    for (let ahead = 0; ; ahead++) {
      const lastDay = new Date(Date.UTC(year, month + ahead + 1, 0));
      const key = monthOf(lastDay);
      if (key > lastMonth) break;
      const days = lastDay.getUTCDate();
      const daysLeft = ahead === 0 ? days - today.getUTCDate() + 1 : days;
      const missing = referenceCents - inMonth(spent, key) - inMonth(upcoming, key);
      estimatedCents += Math.max(
        0,
        Math.min(missing, Math.round((referenceCents * daysLeft) / days))
      );
    }
    return {
      category,
      source: budget === undefined ? "history" : "budget",
      referenceCents,
      estimatedCents
    };
  });
}

/** The same, from what the foyer recorded. */
export async function loadEverydaySpending(
  foyerId: string,
  today: Date,
  monthEnd: Date,
  upcoming: MonthlyCents
): Promise<EverydaySpending[]> {
  const from = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - REFERENCE_MONTHS, 1)
  );
  const [categories, budgets, first, days] = await Promise.all([
    foyerCategories(foyerId),
    prisma.categoryBudget.findMany({ where: { foyerId }, orderBy: { startMonth: "asc" } }),
    prisma.transaction.aggregate({ where: { foyerId }, _min: { date: true } }),
    // By day because Prisma cannot group by month: a few rows, over these months only.
    prisma.transaction.groupBy({
      by: ["category", "date"],
      where: { foyerId, type: "expense", date: { gte: from, lte: monthEnd } },
      _sum: { amountCents: true }
    })
  ]);
  const spent: MonthlyCents = new Map();
  for (const { category, date, _sum } of days) {
    addCents(spent, date, category, _sum.amountCents ?? 0);
  }
  return estimateEverydaySpending({
    categories: categories.budgeted,
    today,
    lastMonth: monthOf(monthEnd),
    firstDate: first._min.date,
    // Without what past months left: it may be spent, but nothing says it will (037 FR-005).
    budgets: new Map([...budgetsAt(budgets, today)].map(([key, b]) => [key, b.amountCents])),
    spent,
    upcoming
  });
}
