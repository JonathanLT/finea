import { prisma } from "../../lib/prisma.js";
import type { Prisma, Transaction } from "@prisma/client";

type LinkableTransaction = Pick<
  Transaction,
  "id" | "foyerId" | "recordedByUserId" | "category" | "type" | "amountCents" | "date"
>;

function isEpargneExpense(transaction: LinkableTransaction): boolean {
  return transaction.category === "epargne" && transaction.type === "expense";
}

/**
 * Creates the automatic contribution for an "Épargne" expense (FR-003, FR-005), targeting
 * the foyer's default savings goal. A no-op if the transaction isn't an "Épargne" expense,
 * the foyer has no default goal yet (FR-006 — the expense stays recorded, just unlinked),
 * or it is already linked (idempotent, backing the FR-007 backfill and repeated recurring
 * generation calls).
 */
export async function link(transaction: LinkableTransaction): Promise<void> {
  if (!isEpargneExpense(transaction)) return;

  const foyer = await prisma.foyer.findUniqueOrThrow({ where: { id: transaction.foyerId } });
  const goalId = foyer.defaultSavingsGoalId;
  if (!goalId) return;

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.goalEntry.createMany({
      data: {
        goalId,
        foyerId: transaction.foyerId,
        type: "contribution",
        amountCents: transaction.amountCents,
        date: transaction.date,
        recordedByUserId: transaction.recordedByUserId,
        sourceTransactionId: transaction.id
      },
      // Already linked, possibly by another request at this very moment.
      skipDuplicates: true
    });
    if (count > 0) {
      await tx.savingsGoal.update({
        where: { id: goalId },
        data: { version: { increment: 1 } }
      });
    }
  });
}

/** Removes a transaction's automatic contribution, if it has one (FR-010). */
export async function unlink(transactionId: string): Promise<void> {
  const entry = await prisma.goalEntry.findUnique({ where: { sourceTransactionId: transactionId } });
  if (!entry) return;

  await prisma.$transaction([
    prisma.savingsGoal.update({ where: { id: entry.goalId }, data: { version: { increment: 1 } } }),
    prisma.goalEntry.delete({ where: { id: entry.id } })
  ]);
}

/**
 * Keeps an already-linked automatic contribution's amount/date matching its source
 * transaction (FR-008). A no-op if the transaction has no linked entry, or nothing that
 * mirrors onto GoalEntry actually changed.
 */
export async function sync(transaction: LinkableTransaction): Promise<void> {
  const entry = await prisma.goalEntry.findUnique({ where: { sourceTransactionId: transaction.id } });
  if (!entry) return;
  if (entry.amountCents === transaction.amountCents && entry.date.getTime() === transaction.date.getTime()) return;

  await prisma.$transaction([
    prisma.savingsGoal.update({ where: { id: entry.goalId }, data: { version: { increment: 1 } } }),
    prisma.goalEntry.update({
      where: { id: entry.id },
      data: { amountCents: transaction.amountCents, date: transaction.date }
    })
  ]);
}

/**
 * Reconciles a transaction's link after an edit (FR-008/FR-009): category left "Épargne" →
 * unlink; category entered "Épargne" → link; stayed an "Épargne" expense → sync amount/date.
 */
export async function reconcileOnEdit(
  before: LinkableTransaction,
  after: LinkableTransaction
): Promise<void> {
  const wasEpargneExpense = isEpargneExpense(before);
  const isNowEpargneExpense = isEpargneExpense(after);

  if (wasEpargneExpense && !isNowEpargneExpense) {
    await unlink(before.id);
  } else if (!wasEpargneExpense && isNowEpargneExpense) {
    await link(after);
  } else if (wasEpargneExpense && isNowEpargneExpense) {
    await sync(after);
  }
}

/**
 * One-time backfill when a goal becomes the foyer's default (FR-007): every "Épargne"
 * expense the foyer already has with no contribution yet gets one, in a single batch. The
 * goal's version is bumped once by the caller for the whole request, not once per entry
 * here — unlike `link`, which bumps once per transaction because it runs per-transaction.
 * Takes an optional transaction client so the caller can run it atomically alongside the
 * default-goal designation itself (setDefaultGoal, savings-goals.service.ts).
 */
export async function backfillUnlinkedEpargneExpenses(
  foyerId: string,
  goalId: string,
  client: Prisma.TransactionClient = prisma
): Promise<void> {
  const unlinked = await client.transaction.findMany({
    where: { foyerId, category: "epargne", type: "expense", linkedGoalEntry: null }
  });
  if (unlinked.length === 0) return;

  await client.goalEntry.createMany({
    data: unlinked.map((t) => ({
      goalId,
      foyerId,
      type: "contribution" as const,
      amountCents: t.amountCents,
      date: t.date,
      recordedByUserId: t.recordedByUserId,
      sourceTransactionId: t.id
    }))
  });
}
