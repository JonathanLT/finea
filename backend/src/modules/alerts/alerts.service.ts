import type { TransactionType } from "@prisma/client";
import { formatAmount, formatDay, translate, type Language } from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { listBudgets } from "../budgets/budgets.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { balanceCents, foyerAccounts } from "../accounts/accounts.service.js";
import { computeDailyProjection } from "../dashboard/daily-projection.js";
import { collectDueOccurrences } from "../recurring-rules/occurrence-dates.js";
import { lowPointAlert } from "./low-point-alert.js";

const WINDOW_DAYS = 7;

export interface Alert {
  /** Stable for one same situation, so that it is only ever emailed once. */
  key: string;
  severity: "warning" | "danger";
  label: string;
}

export interface UpcomingOccurrence {
  recurringRuleId: string;
  date: string;
  type: TransactionType;
  amountCents: number;
  /** What it does to the foyer's balance. */
  effectCents: number;
  label: string;
  /** Set when it would overdraw the foyer (FR-003). */
  alert: Alert | null;
}

/**
 * What deserves attention now (012-proactive-alerts), worded in `language`: computed on every
 * call, never stored.
 */
export async function computeAlerts(foyerId: string, language: Language) {
  // First, on its own: it generates the occurrences due today, which the rules then reflect.
  const projection = await computeDailyProjection(foyerId);
  const { overview, lowPoint } = projection;
  const horizon = today();
  horizon.setUTCDate(horizon.getUTCDate() + WINDOW_DAYS);

  const [categories, accounts, foyer, rules, budgets] = await Promise.all([
    foyerCategories(foyerId),
    foyerAccounts(foyerId),
    prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } }),
    prisma.recurringRule.findMany({
      where: { foyerId, active: true },
      // Occurrences of a same day keep this order, whatever is changed in a rule.
      orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    }),
    listBudgets(foyerId)
  ]);
  const amount = (cents: number) => formatAmount(language, foyer.currency, cents);

  const alerts: Alert[] = [];
  if (overview.endOfMonthBalanceCents < 0) {
    const estimatedCents = overview.everydaySpending.reduce((sum, c) => sum + c.estimatedCents, 0);
    // Two keys: a member who asked for emails hears about each level once (026 FR-013 to FR-015).
    const certain = overview.endOfMonthBalanceCents + estimatedCents < 0;
    alerts.push({
      key: `${certain ? "negative" : "negative-estimated"}:${overview.month}`,
      severity: certain ? "danger" : "warning",
      label: translate(
        language,
        certain
          ? "Votre solde estimé en fin de mois sera négatif de {amount}."
          : "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.",
        { amount: amount(-overview.endOfMonthBalanceCents) }
      )
    });
  }

  const low = lowPointAlert(projection, foyer.alertThresholdCents, alerts[0], language, amount);
  if (low) alerts.push(low);

  for (const { category, budgetCents, carriedCents, spentCents } of budgets) {
    if (budgetCents === null) continue;
    const availableCents = budgetCents + carriedCents;
    if (spentCents * 10 < availableCents * 9) continue;
    const exceeded = spentCents > availableCents;
    alerts.push({
      key: `budget:${category}:${overview.month}:${exceeded ? "exceeded" : "near"}`,
      severity: exceeded ? "danger" : "warning",
      label: translate(
        language,
        exceeded
          ? "La catégorie {category} dépasse son budget du mois de {amount}."
          : "La catégorie {category} approche de son budget du mois : il reste {amount}.",
        {
          category: categories.label(language, category),
          amount: amount(Math.abs(availableCents - spentCents))
        }
      )
    });
  }

  const due = rules
    .flatMap((rule) =>
      collectDueOccurrences(
        rule.startDate,
        rule.frequency,
        horizon,
        rule.lastGeneratedUntil,
        rule.endDate
      ).map((date) => ({ rule, date }))
    )
    // On a same day, incomes first: nothing says that the expense is debited before.
    .sort(
      (a, b) =>
        a.date.getTime() - b.date.getTime() ||
        Number(accounts.effectCents(b.rule) > 0) - Number(accounts.effectCents(a.rule) > 0)
    );

  // The balance each day already includes what a member recorded ahead of time.
  const days = [...new Set(due.map(({ date }) => date.getTime()))];
  const recordedCents = new Map(
    await Promise.all(
      days.map(async (day) => [day, await balanceCents(foyerId, accounts, new Date(day))] as const)
    )
  );

  let projectedCents = 0;
  const upcoming = due.map(({ rule, date }): UpcomingOccurrence => {
    const effectCents = accounts.effectCents(rule);
    projectedCents += effectCents;
    const balance = recordedCents.get(date.getTime())! + projectedCents;
    const label = rule.note || categories.label(language, rule.category);
    const isoDate = date.toISOString().slice(0, 10);
    return {
      recurringRuleId: rule.id,
      date: isoDate,
      type: rule.type,
      amountCents: rule.amountCents,
      effectCents,
      label,
      alert:
        effectCents < 0 && balance < 0
          ? {
              key: `overdraft:${rule.id}:${isoDate}`,
              severity: "warning",
              label: translate(
                language,
                "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.",
                { name: label, date: formatDay(language, date), amount: amount(-balance) }
              )
            }
          : null
    };
  });

  return {
    alerts,
    upcoming,
    lowPoint: { ...lowPoint, belowThreshold: lowPoint.amountCents < foyer.alertThresholdCents }
  };
}
