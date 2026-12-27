import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import type { Language } from "../../lib/i18n.js";
import { today } from "../../lib/today.js";
import { MAX_CSV_BYTES } from "./imports.validation.js";
import { parseImportCsv } from "./csv-parser.js";
import { detectDuplicates, detectKnownTransactions } from "./duplicate-detection.js";
import { classifyRows } from "./label-classification.js";
import { parseOfx } from "./ofx-parser.js";
import { lastDate } from "./recurring-detection.js";
import { parseStatement } from "./statement-parser.js";
import { logActivity } from "../activity/activity.service.js";
import { foyerAccounts, type AccountId } from "../accounts/accounts.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { collectDueOccurrences, occurrenceAt } from "../recurring-rules/occurrence-dates.js";
import { newRecurringGroups } from "../recurring-rules/suggestions.service.js";
import { link } from "../savings-goals/savings-link.service.js";
import type { ImportBatch } from "@prisma/client";
import type { ParsedRow } from "./csv-parser.js";

/** What the preview shows and the confirmation saves: the same reading of the same file. */
async function analyse(
  foyerId: string,
  csv: string,
  language: Language,
  accountId: AccountId = null,
  chosenCategories: Record<string, string> = {}
) {
  if (Buffer.byteLength(csv, "utf8") > MAX_CSV_BYTES) {
    throw new HttpError(400, "Ce fichier dépasse la taille maximale autorisée de 10 Mo.");
  }
  const { currency } = await prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } });
  const categories = await foyerCategories(foyerId);
  const accounts = await foyerAccounts(foyerId);
  accounts.assertMatches({ type: "expense", accountId });
  const statement =
    parseOfx(csv, language, currency) ?? parseStatement(csv, language, currency, categories);
  const { totalRows, rows, problems } =
    statement ?? parseImportCsv(csv, language, currency, categories, accounts);
  // A transfer names both of its accounts.
  for (const row of rows) if (row.type !== "transfer") row.accountId ??= accountId;

  const { duplicates, missingOccurrences, confirmedIds } = statement
    ? await detectKnownTransactions(foyerId, rows, language, currency, categories, accountId)
    : {
        duplicates: await detectDuplicates(foyerId, rows, language),
        missingOccurrences: [],
        // Only a bank vouches for what it lists: a file that a member prepared does not.
        confirmedIds: null
      };
  const duplicateRowNumbers = new Set(duplicates.map((d) => d.rowNumber));
  const importableRows = rows.filter((row) => !duplicateRowNumbers.has(row.rowNumber));

  return {
    totalRows,
    importableRows,
    confirmedIds,
    duplicates,
    missingOccurrences,
    problems,
    labels: statement
      ? await classifyRows(foyerId, importableRows, chosenCategories, categories)
      : [],
    recurringGroups: await newRecurringGroups(
      foyerId,
      importableRows,
      Boolean(statement),
      lastDate(rows)
    ),
    goalMappings: await resolveGoalMappings(foyerId, importableRows)
  };
}

function toApi(batch: ImportBatch) {
  return {
    id: batch.id,
    foyerId: batch.foyerId,
    createdByUserId: batch.createdByUserId,
    fileName: batch.fileName,
    totalRows: batch.totalRows,
    importedCount: batch.importedCount,
    duplicateCount: batch.duplicateCount,
    problemCount: batch.problemCount,
    undoneAt: batch.undoneAt ? batch.undoneAt.toISOString() : null,
    createdAt: batch.createdAt.toISOString()
  };
}

/**
 * What undoing this batch would also affect (data-model.md Undo Algorithm step 1, FR-007):
 * edited or verified transactions, and any linked goal entry — removed via the existing
 * cascade regardless of who created it (research.md #8). Zero once the batch is undone,
 * since its transactions no longer exist to carry these flags. What the import itself verified
 * (024) is still at its first version: no member's work would be lost.
 */
async function computeAffected(importBatchId: string) {
  const transactions = await prisma.transaction.findMany({
    where: { importBatchId },
    select: { version: true, verified: true, linkedGoalEntry: { select: { id: true } } }
  });
  return {
    editedCount: transactions.filter((t) => t.version > 1).length,
    verifiedCount: transactions.filter((t) => t.verified && t.version > 1).length,
    linkedGoalEntryCount: transactions.filter((t) => t.linkedGoalEntry).length
  };
}

async function toApiDetail(batch: ImportBatch) {
  return { ...toApi(batch), affected: await computeAffected(batch.id) };
}

interface GoalMapping {
  goalName: string;
  rowNumbers: number[];
  existingGoalId: string | null;
}

/**
 * Groups rows naming a savings goal by case-insensitive name, matching an existing
 * SavingsGoal within the foyer or marking it to be created (research.md #7, FR-012).
 */
async function resolveGoalMappings(foyerId: string, rows: ParsedRow[]): Promise<GoalMapping[]> {
  const named = rows.filter((row) => row.goalName);
  if (named.length === 0) return [];

  const existingGoals = await prisma.savingsGoal.findMany({
    where: { foyerId },
    select: { id: true, name: true }
  });
  const idByLowerName = new Map(existingGoals.map((g) => [g.name.toLowerCase(), g.id]));

  const groups = new Map<string, GoalMapping>();
  for (const row of named) {
    const key = row.goalName!.toLowerCase();
    const group = groups.get(key);
    if (group) group.rowNumbers.push(row.rowNumber);
    else
      groups.set(key, {
        goalName: row.goalName!,
        rowNumbers: [row.rowNumber],
        existingGoalId: idByLowerName.get(key) ?? null
      });
  }
  return [...groups.values()];
}

export async function previewImport(
  foyerId: string,
  input: { fileName: string; csv: string; accountId?: AccountId },
  language: Language
) {
  const { importableRows, confirmedIds, ...preview } = await analyse(
    foyerId,
    input.csv,
    language,
    input.accountId
  );
  return {
    fileName: input.fileName,
    importCount: importableRows.length,
    verifiableCount: confirmedIds ? importableRows.length + confirmedIds.length : 0,
    ...preview
  };
}

/** Each named row's transaction becomes a direct GoalEntry instead of a plain transaction (research.md #7). */
async function createGoalEntryForImportedRow(
  goalId: string,
  transaction: {
    id: string;
    foyerId: string;
    recordedByUserId: string;
    amountCents: number;
    date: Date;
  }
) {
  await prisma.$transaction([
    prisma.savingsGoal.update({ where: { id: goalId }, data: { version: { increment: 1 } } }),
    prisma.goalEntry.create({
      data: {
        goalId,
        foyerId: transaction.foyerId,
        type: "contribution",
        amountCents: transaction.amountCents,
        date: transaction.date,
        recordedByUserId: transaction.recordedByUserId,
        sourceTransactionId: transaction.id
      }
    })
  ]);
}

async function createImportedTransaction(
  foyerId: string,
  createdByUserId: string,
  importBatchId: string,
  row: ParsedRow,
  verified: boolean,
  recurringRuleId?: string,
  goalId?: string
) {
  const transaction = await prisma.transaction.create({
    data: {
      foyerId,
      recordedByUserId: createdByUserId,
      importBatchId,
      recurringRuleId,
      accountId: row.accountId,
      toAccountId: row.toAccountId,
      type: row.type,
      category: row.category,
      amountCents: row.amountCents,
      date: row.date,
      note: row.note,
      verified
    }
  });
  if (goalId) {
    await createGoalEntryForImportedRow(goalId, transaction);
  } else {
    await link(transaction);
  }
}

export async function confirmImport(
  foyerId: string,
  createdByUserId: string,
  input: {
    fileName: string;
    csv: string;
    accountId?: AccountId;
    declinedRecurringGroupKeys?: string[];
    categories?: Record<string, string>;
    verify?: boolean;
  },
  language: Language
) {
  const {
    totalRows,
    importableRows,
    confirmedIds,
    duplicates,
    problems,
    recurringGroups,
    goalMappings
  } = await analyse(foyerId, input.csv, language, input.accountId, input.categories);
  const verified = Boolean(input.verify && confirmedIds);

  const declined = new Set(input.declinedRecurringGroupKeys ?? []);
  const acceptedGroups = recurringGroups.filter((g) => !declined.has(g.key));
  const groupedRowNumbers = new Set(acceptedGroups.flatMap((g) => g.rowNumbers));
  const plainRows = importableRows.filter((row) => !groupedRowNumbers.has(row.rowNumber));
  const rowsByNumber = new Map(importableRows.map((row) => [row.rowNumber, row]));

  const goalIdByRowNumber = new Map<number, string>();
  for (const mapping of goalMappings) {
    const goalId =
      mapping.existingGoalId ??
      (
        await prisma.savingsGoal.create({
          data: {
            foyerId,
            createdByUserId,
            name: mapping.goalName,
            targetAmountCents: null,
            targetDate: null
          }
        })
      ).id;
    for (const rowNumber of mapping.rowNumbers) goalIdByRowNumber.set(rowNumber, goalId);
  }

  const batch = await prisma.$transaction(async (tx) => {
    const created = await tx.importBatch.create({
      data: {
        foyerId,
        createdByUserId,
        fileName: input.fileName,
        totalRows,
        importedCount: importableRows.length,
        duplicateCount: duplicates.length,
        problemCount: problems.length
      }
    });
    if (input.verify && confirmedIds) {
      await tx.transaction.updateMany({
        where: { id: { in: confirmedIds } },
        data: { verified: true, version: { increment: 1 } }
      });
    }
    await logActivity(tx, {
      foyerId,
      actorUserId: createdByUserId,
      action: "imported",
      subject: "import",
      details: { fileName: input.fileName, count: importableRows.length }
    });
    return created;
  });

  for (const group of acceptedGroups) {
    const startDate = new Date(group.startDate);
    // The due date of the last row, which a bank may have booked a few days off.
    const lastDue = occurrenceAt(startDate, group.frequency, group.rowNumbers.length - 1);
    // A member keeps their file up to date themselves: the balance must stay the file's. A later
    // bank statement finds what the rule recorded, so there the rule catches up.
    const alreadyDue = confirmedIds
      ? []
      : collectDueOccurrences(startDate, group.frequency, today(), lastDue, null);
    const rule = await prisma.recurringRule.create({
      data: {
        foyerId,
        createdByUserId,
        importBatchId: batch.id,
        accountId: group.accountId,
        type: group.type,
        category: group.category,
        amountCents: group.amountCents,
        note: group.note,
        frequency: group.frequency,
        startDate,
        lastGeneratedUntil: alreadyDue.at(-1) ?? lastDue
      }
    });
    for (const rowNumber of group.rowNumbers) {
      await createImportedTransaction(
        foyerId,
        createdByUserId,
        batch.id,
        rowsByNumber.get(rowNumber)!,
        verified,
        rule.id,
        goalIdByRowNumber.get(rowNumber)
      );
    }
  }

  for (const row of plainRows) {
    await createImportedTransaction(
      foyerId,
      createdByUserId,
      batch.id,
      row,
      verified,
      undefined,
      goalIdByRowNumber.get(row.rowNumber)
    );
  }

  return toApiDetail(batch);
}

export async function listImportBatches(foyerId: string) {
  const batches = await prisma.importBatch.findMany({
    where: { foyerId },
    orderBy: { createdAt: "desc" }
  });
  return batches.map(toApi);
}

async function findBatchOrThrow(foyerId: string, importBatchId: string) {
  const batch = await prisma.importBatch.findFirst({ where: { id: importBatchId, foyerId } });
  if (!batch) throw new HttpError(404, "Cet import n'existe pas.");
  return batch;
}

export async function getImportBatchDetail(foyerId: string, importBatchId: string) {
  return toApiDetail(await findBatchOrThrow(foyerId, importBatchId));
}

/**
 * Removes everything this batch created (data-model.md Undo Algorithm step 2, FR-007):
 * deleting its Transactions cascades their linked GoalEntries, so only the affected
 * SavingsGoals' versions need bumping by hand.
 */
export async function undoImportBatch(foyerId: string, actorUserId: string, importBatchId: string) {
  const batch = await findBatchOrThrow(foyerId, importBatchId);
  if (batch.undoneAt) {
    throw new HttpError(409, "Cet import a déjà été annulé.");
  }

  const linkedGoalIds = (
    await prisma.goalEntry.findMany({
      where: { sourceTransaction: { importBatchId } },
      select: { goalId: true }
    })
  ).map((e) => e.goalId);

  await prisma.$transaction(async (tx) => {
    await tx.transaction.deleteMany({ where: { importBatchId } });
    await tx.recurringRule.deleteMany({ where: { importBatchId } });
    await tx.savingsGoal.updateMany({
      where: { id: { in: linkedGoalIds } },
      data: { version: { increment: 1 } }
    });
    await tx.importBatch.update({ where: { id: importBatchId }, data: { undoneAt: new Date() } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "import_undone",
      subject: "import",
      details: { fileName: batch.fileName, count: batch.importedCount }
    });
  });
}
