import type { RecurringRule } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { detectRecurringGroups } from "../imports/recurring-detection.js";
import { occurrenceAt } from "./occurrence-dates.js";

type Pattern = Pick<RecurringRule, "type" | "amountCents" | "frequency">;

const samePattern = (a: Pattern) => (b: Pattern) =>
  a.type === b.type && a.amountCents === b.amountCents && a.frequency === b.frequency;

/** Leaves out what already repeats by itself in this foyer: it would be counted twice. */
export async function newRecurringGroups(
  foyerId: string,
  ...args: Parameters<typeof detectRecurringGroups>
) {
  const rules = await prisma.recurringRule.findMany({ where: { foyerId } });
  return detectRecurringGroups(...args).filter((group) => !rules.some(samePattern(group)));
}

/** What the members keep recording by hand, with the next date that a rule would take over from. */
export async function suggestRecurringRules(foyerId: string) {
  const [transactions, deletions] = await Promise.all([
    prisma.transaction.findMany({
      where: { foyerId, recurringRuleId: null, note: { not: null } }
    }),
    // The transactions of a deleted rule now look recorded by hand.
    prisma.activityEntry.findMany({
      where: { foyerId, subject: "recurring_rule", action: "deleted" },
      select: { details: true }
    })
  ]);
  const deleted = deletions.map(({ details }) => details as unknown as Pattern);
  const rows = transactions.map((t, index) => ({ ...t, note: t.note!, rowNumber: index }));
  const groups = await newRecurringGroups(foyerId, rows, true, today());
  return groups
    .filter((group) => !deleted.some(samePattern(group)))
    .map(({ accountId, type, category, amountCents, note, frequency, startDate, rowNumbers }) => ({
      accountId: accountId ?? null,
      type,
      category,
      amountCents,
      note: note ?? null,
      frequency,
      count: rowNumbers.length,
      startDate: occurrenceAt(new Date(startDate), frequency, rowNumbers.length)
        .toISOString()
        .slice(0, 10)
    }));
}
