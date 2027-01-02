import { prisma } from "../../lib/prisma.js";
import { generateDueTransactionsForFoyer } from "../recurring-rules/generation.service.js";
import { collectDueOccurrences } from "../recurring-rules/occurrence-dates.js";
import { FinancialCalculationError } from "../../lib/financialCalculationError.js";
import { today as currentDay } from "../../lib/today.js";
import {
  accountBalances,
  balanceCents,
  foyerAccounts,
  type Accounts
} from "../accounts/accounts.service.js";
import {
  addCents,
  loadEverydaySpending,
  type EverydaySpending,
  type MonthlyCents
} from "./everyday-spending.js";
import type { RecurringRule, TransactionType } from "@prisma/client";

interface ProjectedOccurrence {
  recurringRuleId: string;
  date: string;
  type: TransactionType;
  category: string;
  note: string | null;
  amountCents: number;
  accountId: string | null;
  toAccountId: string | null;
  /** What it does to the foyer's balance: nothing for a transfer between everyday accounts. */
  effectCents: number;
}

/** Resolves the viewed month (default: today's) into its canonical string and day bounds. */
export function resolveMonth(month: string | undefined, today: Date) {
  const [year, mon] = month
    ? month.split("-").map(Number)
    : [today.getUTCFullYear(), today.getUTCMonth() + 1];
  const monthStart = new Date(Date.UTC(year, mon - 1, 1));
  const monthEnd = new Date(Date.UTC(year, mon, 0));
  return {
    month: `${String(year).padStart(4, "0")}-${String(mon).padStart(2, "0")}`,
    monthStart,
    monthEnd
  };
}

/** What each category cost over a period, both days included. Categories without expenses are left out. */
export async function expensesByCategory(
  foyerId: string,
  dateFrom: Date,
  dateTo: Date,
  recordedByUserId?: string
) {
  const groups = await prisma.transaction.groupBy({
    by: ["category"],
    where: { foyerId, recordedByUserId, type: "expense", date: { gte: dateFrom, lte: dateTo } },
    _sum: { amountCents: true }
  });
  return groups.map(({ category, _sum }) => ({ category, amountCents: _sum.amountCents ?? 0 }));
}

/** The first day of each of the `count` months ending with `lastMonth`, oldest first. */
function monthsUntil(lastMonth: string, count: number) {
  const [year, month] = lastMonth.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)));
}

/** What came in and went out over the `count` months ending with `lastMonth`, oldest first. */
export async function monthlyTotals(
  foyerId: string,
  lastMonth: string,
  count: number,
  recordedByUserId?: string
) {
  const today = currentDay();
  await generateDueTransactionsForFoyer(foyerId, today);
  const { monthEnd } = resolveMonth(lastMonth, today);
  const starts = monthsUntil(lastMonth, count);
  const groups = await prisma.transaction.groupBy({
    by: ["type", "date"],
    where: { foyerId, recordedByUserId, date: { gte: starts[0], lte: monthEnd } },
    _sum: { amountCents: true }
  });
  return starts.map((start) => {
    const month = start.toISOString().slice(0, 7);
    const sum = (type: TransactionType) =>
      groups
        .filter((g) => g.type === type && g.date.toISOString().startsWith(month))
        .reduce((total, g) => total + (g._sum.amountCents ?? 0), 0);
    return {
      month,
      isPastMonth: resolveMonth(month, today).monthEnd < today,
      recordedIncomeCents: sum("income"),
      recordedExpenseCents: sum("expense")
    };
  });
}

/** A foyer's dashboard for one month, today's by default. */
export async function computeMonthlyOverview(foyerId: string, month?: string) {
  const [overview] = await computeMonthlyOverviews(
    foyerId,
    month ?? resolveMonth(undefined, currentDay()).month,
    1
  );
  return overview;
}

/**
 * Computes a foyer's dashboard for the `count` months ending with `lastMonth` (data-model.md's
 * Computation Algorithm). Triggers today's catch-up recurring-rule generation first (FR-013), then
 * derives every figure fresh from Transaction/RecurringRule — nothing here is persisted.
 */
export async function computeMonthlyOverviews(foyerId: string, lastMonth: string, count: number) {
  const today = currentDay();
  await generateDueTransactionsForFoyer(foyerId, today);
  const accounts = await foyerAccounts(foyerId);
  const [currentBalanceCents, balances, activeRules] = await Promise.all([
    balanceCents(foyerId, accounts, today),
    accounts.own.length > 0 ? accountBalances(foyerId, accounts, today) : null,
    prisma.recurringRule.findMany({
      where: { foyerId, active: true },
      // Occurrences of a same day keep this order, whatever is changed in a rule.
      orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    })
  ]);
  const shared = { today, accounts, currentBalanceCents, balances, activeRules };
  return Promise.all(
    monthsUntil(lastMonth, count).map((start) =>
      overviewOf(foyerId, start.toISOString().slice(0, 7), shared)
    )
  );
}

async function overviewOf(
  foyerId: string,
  month: string,
  {
    today,
    accounts,
    currentBalanceCents,
    balances,
    activeRules
  }: {
    today: Date;
    accounts: Accounts;
    currentBalanceCents: number;
    balances: Awaited<ReturnType<typeof accountBalances>> | null;
    activeRules: RecurringRule[];
  }
) {
  const { monthStart, monthEnd } = resolveMonth(month, today);
  const isPastMonth = monthEnd < today;

  const [monthGroups, recordedEndBalanceCents] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["type"],
      where: { foyerId, date: { gte: monthStart, lte: monthEnd } },
      _sum: { amountCents: true }
    }),
    // Counts what a member already recorded for later this month too: it is a fact, and the
    // end-of-month balance would otherwise contradict the month's own totals (FR-011).
    balanceCents(foyerId, accounts, monthEnd)
  ]);

  const recordedIncomeCents = monthGroups.find((g) => g.type === "income")?._sum.amountCents ?? 0;
  const recordedExpenseCents = monthGroups.find((g) => g.type === "expense")?._sum.amountCents ?? 0;

  let endOfMonthBalanceCents = recordedEndBalanceCents;
  const upcomingOccurrences: ProjectedOccurrence[] = [];
  let everydaySpending: EverydaySpending[] = [];

  if (!isPastMonth) {
    const upcomingExpenses: MonthlyCents = new Map();
    for (const rule of activeRules) {
      const pending = collectDueOccurrences(
        rule.startDate,
        rule.frequency,
        monthEnd,
        rule.lastGeneratedUntil,
        rule.endDate
      );
      const effectCents = accounts.effectCents(rule);
      for (const date of pending) {
        endOfMonthBalanceCents += effectCents;
        if (rule.type === "expense") {
          addCents(upcomingExpenses, date, rule.category, rule.amountCents);
        }
        if (date >= monthStart) {
          upcomingOccurrences.push({
            recurringRuleId: rule.id,
            date: date.toISOString().slice(0, 10),
            type: rule.type,
            category: rule.category,
            note: rule.note,
            amountCents: rule.amountCents,
            accountId: rule.accountId,
            toAccountId: rule.toAccountId,
            effectCents
          });
        }
      }
    }

    everydaySpending = await loadEverydaySpending(foyerId, today, monthEnd, upcomingExpenses);
    for (const { estimatedCents } of everydaySpending) endOfMonthBalanceCents -= estimatedCents;
  }

  upcomingOccurrences.sort((a, b) => a.date.localeCompare(b.date));

  // 017-production-observability FR-001: a solde/projection calculation that produces a
  // non-finite-integer amount is an incoherent result, not just a thrown exception.
  for (const [field, cents] of Object.entries({
    currentBalanceCents,
    recordedIncomeCents,
    recordedExpenseCents,
    endOfMonthBalanceCents
  })) {
    if (!Number.isInteger(cents)) {
      throw new FinancialCalculationError(
        "dashboard.computeMonthlyOverview",
        `${field} is not a finite integer (got ${cents}) for foyer ${foyerId}`
      );
    }
  }

  return {
    month,
    isPastMonth,
    currentBalanceCents,
    /** Today's, one per account; empty for a foyer that only has the main one (033). */
    accounts: [...(balances ?? [])].map(([id, balanceCents]) => ({ id, balanceCents })),
    recordedIncomeCents,
    recordedExpenseCents,
    endOfMonthBalanceCents,
    endOfMonthBalanceIsProjected: !isPastMonth,
    upcomingOccurrences,
    /** Already taken off endOfMonthBalanceCents; empty for a past month (026). */
    everydaySpending
  };
}
