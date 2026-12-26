import { prisma } from "../../lib/prisma.js";
import { collectDueOccurrences } from "./occurrence-dates.js";
import { link } from "../savings-goals/savings-link.service.js";
import { FinancialCalculationError } from "../../lib/financialCalculationError.js";
import type { RecurringRule } from "@prisma/client";

/**
 * Idempotent catch-up generation (data-model.md "Generation Algorithm"): steps
 * from the rule's cursor up to `today`, inserts one real Transaction per due
 * date, and advances the cursor. Safe to call repeatedly for the same rule —
 * the partial unique index on (recurringRuleId, date) plus skipDuplicates
 * means a re-run with nothing new due performs no writes (FR-004).
 */
export async function generateDueTransactions(rule: RecurringRule, today: Date): Promise<void> {
  const due = collectDueOccurrences(
    rule.startDate,
    rule.frequency,
    today,
    rule.lastGeneratedUntil,
    rule.endDate
  );
  if (due.length === 0) return;

  // 017-production-observability FR-001: a generated occurrence with an invalid date or a
  // non-finite amount is an incoherent result, not just a thrown exception.
  if (due.some((date) => Number.isNaN(date.getTime())) || !Number.isInteger(rule.amountCents)) {
    throw new FinancialCalculationError(
      "recurring-rules.generateDueTransactions",
      `rule ${rule.id} produced an invalid occurrence date or a non-finite amountCents (${rule.amountCents})`
    );
  }

  await prisma.transaction.createMany({
    data: due.map((date) => ({
      foyerId: rule.foyerId,
      recordedByUserId: rule.createdByUserId,
      recurringRuleId: rule.id,
      accountId: rule.accountId,
      toAccountId: rule.toAccountId,
      type: rule.type,
      category: rule.category,
      amountCents: rule.amountCents,
      date,
      note: rule.note
    })),
    skipDuplicates: true
  });

  await prisma.recurringRule.update({
    where: { id: rule.id },
    data: { lastGeneratedUntil: due[due.length - 1] }
  });

  // createMany doesn't return the inserted rows, so re-read exactly the batch just
  // generated and link every "Épargne" one, same as a manually recorded expense (FR-003,
  // 008 research.md #6).
  if (rule.category === "epargne" && rule.type === "expense") {
    const generated = await prisma.transaction.findMany({
      where: { recurringRuleId: rule.id, date: { in: due } }
    });
    for (const transaction of generated) {
      await link(transaction);
    }
  }
}

export async function generateDueTransactionsForFoyer(foyerId: string, today: Date): Promise<void> {
  const activeRules = await prisma.recurringRule.findMany({ where: { foyerId, active: true } });
  for (const rule of activeRules) {
    await generateDueTransactions(rule, today);
  }
}
