import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import { today } from "../../lib/today.js";
import { logActivity } from "../activity/activity.service.js";
import { accountFields, foyerAccounts, type AccountId } from "../accounts/accounts.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { assertEndDateNotBeforeStartDate } from "./recurring-rules.validation.js";
import { generateDueTransactions, generateDueTransactionsForFoyer } from "./generation.service.js";
import { collectDueOccurrences, nextOccurrence } from "./occurrence-dates.js";
import type { Prisma, RecurringFrequency, RecurringRule, TransactionType } from "@prisma/client";

/**
 * What members skipped and can still restore (036). The generation stops at today: only a skip
 * moves the cursor beyond.
 */
function skippedDates(rule: RecurringRule): Date[] {
  const { startDate, frequency, lastGeneratedUntil, endDate } = rule;
  if (!lastGeneratedUntil || lastGeneratedUntil <= today()) return [];
  return collectDueOccurrences(startDate, frequency, lastGeneratedUntil, null, endDate).filter(
    (date) => date > today()
  );
}

/** The cursor as the generation left it, before any skip. */
function cursorWithoutSkips({ startDate, frequency, lastGeneratedUntil, endDate }: RecurringRule) {
  if (!lastGeneratedUntil || lastGeneratedUntil <= today()) return lastGeneratedUntil;
  return collectDueOccurrences(startDate, frequency, today(), null, endDate).at(-1) ?? null;
}

function toApi(rule: RecurringRule) {
  const next = nextOccurrence(rule.startDate, rule.frequency, rule.lastGeneratedUntil);
  const isOver = rule.endDate !== null && next > rule.endDate;

  return {
    id: rule.id,
    foyerId: rule.foyerId,
    createdByUserId: rule.createdByUserId,
    accountId: rule.accountId,
    toAccountId: rule.toAccountId,
    type: rule.type,
    category: rule.category,
    amountCents: rule.amountCents,
    frequency: rule.frequency,
    startDate: rule.startDate.toISOString().slice(0, 10),
    endDate: rule.endDate ? rule.endDate.toISOString().slice(0, 10) : null,
    note: rule.note,
    active: rule.active,
    nextOccurrenceDate: rule.active && !isOver ? next.toISOString().slice(0, 10) : null,
    skippedDates: skippedDates(rule).map((date) => date.toISOString().slice(0, 10)),
    version: rule.version,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString()
  };
}

/** What identifies a rule in the activity log, even once deleted. */
function toActivityDetails(
  rule: Pick<RecurringRule, "type" | "category" | "amountCents" | "frequency" | "note">
) {
  return {
    type: rule.type,
    category: rule.category,
    amountCents: rule.amountCents,
    frequency: rule.frequency,
    note: rule.note
  };
}

export async function createRecurringRule(
  foyerId: string,
  createdByUserId: string,
  input: {
    accountId?: AccountId;
    toAccountId?: AccountId;
    type: TransactionType;
    category: string;
    amountCents: number;
    frequency: RecurringFrequency;
    startDate: Date;
    endDate?: Date | null;
    note?: string;
  }
) {
  (await foyerCategories(foyerId)).assertMatches(input.type, input.category);
  const accounts = accountFields(input);
  (await foyerAccounts(foyerId)).assertMatches({ type: input.type, ...accounts });
  assertEndDateNotBeforeStartDate(input.startDate, input.endDate);

  const created = await prisma.$transaction(async (tx) => {
    const rule = await tx.recurringRule.create({
      data: {
        foyerId,
        createdByUserId,
        ...accounts,
        type: input.type,
        category: input.category,
        amountCents: input.amountCents,
        frequency: input.frequency,
        startDate: input.startDate,
        endDate: input.endDate,
        note: input.note
      }
    });
    await logActivity(tx, {
      foyerId,
      actorUserId: createdByUserId,
      action: "created",
      subject: "recurring_rule",
      details: toActivityDetails(rule)
    });
    return rule;
  });

  await generateDueTransactions(created, today());
  const refreshed = await prisma.recurringRule.findUniqueOrThrow({ where: { id: created.id } });
  return toApi(refreshed);
}

export async function listRecurringRules(foyerId: string) {
  await generateDueTransactionsForFoyer(foyerId, today());
  const rules = await prisma.recurringRule.findMany({
    where: { foyerId },
    orderBy: { createdAt: "asc" }
  });
  return rules.map(toApi);
}

async function findRule(foyerId: string, ruleId: string) {
  const rule = await prisma.recurringRule.findUnique({ where: { id: ruleId } });
  if (!rule || rule.foyerId !== foyerId) {
    throw new HttpError(404, "Cette récurrence est introuvable dans ce foyer.");
  }
  return rule;
}

/** The only way to change a rule: refuses a stale version and logs who did it. */
async function updateAndLog(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  expectedVersion: number,
  changes: Prisma.RecurringRuleUncheckedUpdateManyInput,
  activity: Prisma.InputJsonObject = {}
) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.recurringRule.updateMany({
      where: { id: ruleId, foyerId, version: expectedVersion },
      data: { ...changes, version: { increment: 1 } }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez."
      );
    }
    const updated = await tx.recurringRule.findUniqueOrThrow({ where: { id: ruleId } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "recurring_rule",
      details: { ...toActivityDetails(updated), ...activity }
    });
    return updated;
  });
}

export async function editRecurringRule(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  expectedVersion: number,
  changes: Partial<{
    accountId: AccountId;
    toAccountId: AccountId;
    type: TransactionType;
    category: string;
    amountCents: number;
    frequency: RecurringFrequency;
    endDate: Date | null;
    note: string;
  }>
) {
  const existing = await findRule(foyerId, ruleId);

  const nextType = changes.type ?? existing.type;
  const nextCategory = changes.category ?? existing.category;
  (await foyerCategories(foyerId)).assertMatches(nextType, nextCategory);
  const accounts = accountFields({ ...existing, ...changes });
  (await foyerAccounts(foyerId)).assertMatches({ type: nextType, ...accounts });
  if (changes.endDate !== undefined) {
    assertEndDateNotBeforeStartDate(existing.startDate, changes.endDate);
  }

  return toApi(
    await updateAndLog(foyerId, actorUserId, ruleId, expectedVersion, {
      ...changes,
      ...accounts,
      type: nextType,
      category: nextCategory,
      // The occurrences skipped are no longer the same.
      ...(changes.frequency &&
        changes.frequency !== existing.frequency && {
          lastGeneratedUntil: cursorWithoutSkips(existing)
        })
    })
  );
}

export async function setActive(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  active: boolean,
  expectedVersion: number
) {
  const existing = await findRule(foyerId, ruleId);

  // Resuming only looks forward (FR-008): skip whatever fell due before today during the pause.
  const yesterday = today();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const lastSkipped =
    active && !existing.active
      ? collectDueOccurrences(
          existing.startDate,
          existing.frequency,
          yesterday,
          existing.lastGeneratedUntil,
          existing.endDate
        ).at(-1)
      : undefined;

  return toApi(
    await updateAndLog(
      foyerId,
      actorUserId,
      ruleId,
      expectedVersion,
      { active, lastGeneratedUntil: lastSkipped },
      { active }
    )
  );
}

/** Moves on to the occurrence after `date`, without recording that one (036). */
export async function skipNextOccurrence(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  date: Date,
  expectedVersion: number
) {
  await generateDueTransactionsForFoyer(foyerId, today());
  const rule = await findRule(foyerId, ruleId);
  const next = nextOccurrence(rule.startDate, rule.frequency, rule.lastGeneratedUntil);
  if (!rule.active || next.getTime() !== date.getTime() || (rule.endDate && next > rule.endDate)) {
    throw new HttpError(
      409,
      "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez."
    );
  }
  return toApi(
    await updateAndLog(
      foyerId,
      actorUserId,
      ruleId,
      expectedVersion,
      { lastGeneratedUntil: date },
      { skippedDate: date.toISOString().slice(0, 10) }
    )
  );
}

/** Puts back every occurrence skipped that is still to come (036). */
export async function restoreSkipped(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  expectedVersion: number
) {
  const rule = await findRule(foyerId, ruleId);
  return toApi(
    await updateAndLog(
      foyerId,
      actorUserId,
      ruleId,
      expectedVersion,
      { lastGeneratedUntil: cursorWithoutSkips(rule) },
      { restored: true }
    )
  );
}

export async function deleteRecurringRule(
  foyerId: string,
  actorUserId: string,
  ruleId: string,
  expectedVersion: number
) {
  const existing = await findRule(foyerId, ruleId);

  await prisma.$transaction(async (tx) => {
    const result = await tx.recurringRule.deleteMany({
      where: { id: ruleId, foyerId, version: expectedVersion }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez."
      );
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "recurring_rule",
      details: toActivityDetails(existing)
    });
  });
}
