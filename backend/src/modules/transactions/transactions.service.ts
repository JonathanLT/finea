import { randomUUID } from "node:crypto";
import { parseAmount } from "../../lib/currency.js";
import { fold } from "../../lib/fold.js";
import { HttpError } from "../../lib/httpError.js";
import type { Language } from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { logActivity } from "../activity/activity.service.js";
import { accountFields, foyerAccounts, type AccountId } from "../accounts/accounts.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { amountCentsSchema } from "./transactions.validation.js";
import { generateDueTransactionsForFoyer } from "../recurring-rules/generation.service.js";
import { link, reconcileOnEdit } from "../savings-goals/savings-link.service.js";
import type { Prisma, Transaction, TransactionType } from "@prisma/client";

const withRelations = {
  include: {
    linkedGoalEntry: { select: { id: true } },
    // Never its bytes: a list would load every file.
    receipt: { select: { fileName: true, contentType: true, createdAt: true } }
  }
} as const;

function toApi(t: {
  id: string;
  foyerId: string;
  recordedByUserId: string;
  recurringRuleId: string | null;
  accountId: string | null;
  toAccountId: string | null;
  type: TransactionType;
  category: string;
  amountCents: number;
  date: Date;
  note: string | null;
  verified: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  linkedGoalEntry: { id: string } | null;
  receipt: { fileName: string; contentType: string; createdAt: Date } | null;
}) {
  return {
    id: t.id,
    foyerId: t.foyerId,
    recordedByUserId: t.recordedByUserId,
    recurringRuleId: t.recurringRuleId,
    accountId: t.accountId,
    toAccountId: t.toAccountId,
    type: t.type,
    category: t.category,
    amountCents: t.amountCents,
    date: t.date.toISOString().slice(0, 10),
    note: t.note,
    verified: t.verified,
    version: t.version,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    linkedGoalEntryId: t.linkedGoalEntry?.id ?? null,
    receipt: t.receipt
  };
}

/** What identifies a transaction in the activity log, even once deleted. */
export function toActivityDetails(
  t: Pick<Transaction, "type" | "category" | "amountCents" | "date" | "note">
) {
  return {
    type: t.type,
    category: t.category,
    amountCents: t.amountCents,
    date: t.date.toISOString().slice(0, 10),
    note: t.note
  };
}

export async function recordTransaction(
  foyerId: string,
  recordedByUserId: string,
  input: {
    /** Chosen by the app, which sends an entry again when it never got the answer. */
    id?: string;
    accountId?: AccountId;
    toAccountId?: AccountId;
    type: TransactionType;
    category: string;
    amountCents: number;
    date: Date;
    note?: string;
  }
) {
  (await foyerCategories(foyerId)).assertMatches(input.type, input.category);
  const accounts = accountFields(input);
  (await foyerAccounts(foyerId)).assertMatches({ type: input.type, ...accounts });
  await generateDueTransactionsForFoyer(foyerId, today());

  const id = input.id ?? randomUUID();
  const created = await prisma.$transaction(async (tx) => {
    const { count } = await tx.transaction.createMany({
      data: {
        id,
        foyerId,
        recordedByUserId,
        ...accounts,
        type: input.type,
        category: input.category,
        amountCents: input.amountCents,
        date: input.date,
        note: input.note
      },
      // Already recorded by an earlier attempt (016-pwa-offline FR-008).
      skipDuplicates: true
    });
    const transaction = await tx.transaction.findFirst({
      where: { id, foyerId, recordedByUserId }
    });
    if (!transaction) {
      throw new HttpError(404, "Cette transaction est introuvable dans ce foyer.");
    }
    if (count > 0) {
      await logActivity(tx, {
        foyerId,
        actorUserId: recordedByUserId,
        action: "created",
        subject: "transaction",
        details: toActivityDetails(transaction)
      });
    }
    return transaction;
  });

  await link(created);

  const withLink = await prisma.transaction.findUniqueOrThrow({
    where: { id: created.id },
    ...withRelations
  });
  return toApi(withLink);
}

export interface TransactionFilters {
  type?: TransactionType;
  category?: string;
  /** Null: the main one. A transfer belongs to both its accounts. */
  account?: AccountId;
  /** Who recorded it (035). */
  member?: string;
  dateFrom?: Date;
  dateTo?: Date;
  verified?: boolean;
  /** Matches the note, the category as the member reads it, or the exact amount. */
  q?: string;
}

/** What "23,40 €" or "-23.40" looks for, if the text is an amount. */
function searchedCents(q: string): number | undefined {
  const cents = parseAmount(q.replace(/\p{Sc}/gu, "")) ?? 0;
  return amountCentsSchema.safeParse(Math.abs(cents)).data;
}

/** Shared by `listTransactions` and `countTransactions` so the two can never disagree about which rows match. */
async function buildTransactionWhere(
  foyerId: string,
  { q, ...filters }: TransactionFilters,
  language: Language
): Promise<Prisma.TransactionWhereInput> {
  const amountCents = q && searchedCents(q);
  const categories = q && (await foyerCategories(foyerId));
  return {
    foyerId,
    type: filters.type,
    category: filters.category,
    verified: filters.verified,
    recordedByUserId: filters.member,
    AND:
      filters.account === undefined
        ? undefined
        : {
            OR: [{ accountId: filters.account }, { type: "transfer", toAccountId: filters.account }]
          },
    date: {
      gte: filters.dateFrom,
      lte: filters.dateTo
    },
    OR: categories
      ? [
          { note: { contains: q, mode: "insensitive" } },
          {
            category: {
              in: categories.all.filter((category) =>
                fold(categories.label(language, category)).includes(fold(q!))
              )
            }
          },
          ...(amountCents ? [{ amountCents }] : [])
        ]
      : undefined
  };
}

export async function listTransactions(
  foyerId: string,
  filters: TransactionFilters & {
    /** Omit both for the full (unbounded) list, unchanged from before pagination existed. */
    limit?: number;
    offset?: number;
  },
  language: Language
) {
  await generateDueTransactionsForFoyer(foyerId, today());

  const transactions = await prisma.transaction.findMany({
    where: await buildTransactionWhere(foyerId, filters, language),
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take: filters.limit,
    skip: filters.offset,
    ...withRelations
  });

  return transactions.map(toApi);
}

/**
 * The labels that the members gave, the latest first, each with the categories it went to. Those of
 * an imported statement carry dates and numbers: nobody types them again.
 */
export function listLabels(foyerId: string) {
  return prisma.transaction.groupBy({
    by: ["note", "type", "category"],
    where: { foyerId, importBatchId: null, NOT: [{ note: null }, { note: "" }] },
    orderBy: { _max: { date: "desc" } },
    take: 200
  });
}

/** Exact count and totals of the transactions matching `filters`, regardless of how many would be paginated in (FR-002). */
export async function countTransactions(
  foyerId: string,
  filters: TransactionFilters,
  language: Language
) {
  await generateDueTransactionsForFoyer(foyerId, today());

  const groups = await prisma.transaction.groupBy({
    by: ["type"],
    where: await buildTransactionWhere(foyerId, filters, language),
    _count: true,
    _sum: { amountCents: true }
  });
  const total = (type: TransactionType) =>
    groups.find((group) => group.type === type)?._sum.amountCents ?? 0;
  return {
    count: groups.reduce((sum, group) => sum + group._count, 0),
    incomeCents: total("income"),
    expenseCents: total("expense")
  };
}

export async function editTransaction(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  expectedVersion: number,
  changes: Partial<{
    accountId: AccountId;
    toAccountId: AccountId;
    type: TransactionType;
    category: string;
    amountCents: number;
    date: Date;
    note: string;
  }>
) {
  const existing = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!existing || existing.foyerId !== foyerId) {
    throw new HttpError(404, "Cette transaction est introuvable dans ce foyer.");
  }

  const nextType = changes.type ?? existing.type;
  const nextCategory = changes.category ?? existing.category;
  (await foyerCategories(foyerId)).assertMatches(nextType, nextCategory);
  const accounts = accountFields({ ...existing, ...changes });
  (await foyerAccounts(foyerId)).assertMatches({ type: nextType, ...accounts });

  const updated = await updateAndLog(foyerId, actorUserId, transactionId, expectedVersion, {
    ...changes,
    ...accounts,
    type: nextType,
    category: nextCategory
  });
  await reconcileOnEdit(existing, updated);

  const withLink = await prisma.transaction.findUniqueOrThrow({
    where: { id: transactionId },
    ...withRelations
  });
  return toApi(withLink);
}

/** The only way to change a transaction: refuses a stale version and logs who did it. */
async function updateAndLog(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  expectedVersion: number,
  changes: Prisma.TransactionUncheckedUpdateManyInput
) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.transaction.updateMany({
      where: { id: transactionId, foyerId, version: expectedVersion },
      data: { ...changes, version: { increment: 1 } }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez."
      );
    }
    const updated = await tx.transaction.findUniqueOrThrow({ where: { id: transactionId } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "transaction",
      details: toActivityDetails(updated)
    });
    return updated;
  });
}

export async function deleteTransaction(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  expectedVersion: number
) {
  const existing = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: { linkedGoalEntry: { select: { goalId: true } } }
  });
  if (!existing || existing.foyerId !== foyerId) {
    throw new HttpError(404, "Cette transaction est introuvable dans ce foyer.");
  }

  // The linked GoalEntry, if any, is removed by its onDelete: Cascade FK as part of the
  // deleteMany below — bumping the goal's version still needs doing explicitly, in the
  // same transaction, since a cascade never does that (data-model.md, FR-010).
  await prisma.$transaction(async (tx) => {
    const result = await tx.transaction.deleteMany({
      where: { id: transactionId, foyerId, version: expectedVersion }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez."
      );
    }
    if (existing.linkedGoalEntry) {
      await tx.savingsGoal.update({
        where: { id: existing.linkedGoalEntry.goalId },
        data: { version: { increment: 1 } }
      });
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "transaction",
      details: toActivityDetails(existing)
    });
  });
}

export async function setVerified(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  verified: boolean,
  expectedVersion: number
) {
  const existing = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!existing || existing.foyerId !== foyerId) {
    throw new HttpError(404, "Cette transaction est introuvable dans ce foyer.");
  }

  await updateAndLog(foyerId, actorUserId, transactionId, expectedVersion, { verified });

  const updated = await prisma.transaction.findUniqueOrThrow({
    where: { id: transactionId },
    ...withRelations
  });
  return toApi(updated);
}
