import type { RecurringRule } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { labelKey } from "../imports/label-classification.js";
import { detectRecurringGroups, isCloseAmount, SALARY } from "../imports/recurring-detection.js";
import { occurrenceAt } from "./occurrence-dates.js";

type Pattern = Pick<RecurringRule, "type" | "category" | "amountCents" | "frequency"> & {
  note?: string | null;
};

const sameAmount = (a: Pattern, b: Pattern) => a.amountCents === b.amountCents;

/** The amount of a commitment may move a little, a salary's at will. */
const sameLabel = (a: Pattern, b: Pattern) =>
  Boolean(a.note) &&
  labelKey(a) === labelKey(b) &&
  ((a.category === SALARY && b.category === SALARY) || isCloseAmount(a.amountCents, b.amountCents));

/**
 * Leaves out the groups that a pattern already stands for: the one of its label, else one of its
 * amount, since a member may have renamed it. Only one: several transfers may have the same amount.
 */
function withoutKnown<G extends Pattern>(groups: G[], patterns: Pattern[]): G[] {
  const free = [...patterns];
  return [sameLabel, sameAmount].reduce(
    (left, isSame) =>
      left.filter((group) => {
        const index = free.findIndex(
          (p) => p.type === group.type && p.frequency === group.frequency && isSame(p, group)
        );
        if (index >= 0) free.splice(index, 1);
        return index < 0;
      }),
    groups
  );
}

/** Leaves out what already repeats by itself in this foyer: it would be counted twice. */
export async function newRecurringGroups(
  foyerId: string,
  ...args: Parameters<typeof detectRecurringGroups>
) {
  const rules = await prisma.recurringRule.findMany({ where: { foyerId } });
  return withoutKnown(detectRecurringGroups(...args), rules);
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
  const groups = await newRecurringGroups(foyerId, rows, true, today(), true);
  return withoutKnown(groups, deleted).map(
    ({ accountId, type, category, amountCents, note, frequency, startDate, rowNumbers }) => ({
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
    })
  );
}
