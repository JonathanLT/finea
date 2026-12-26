import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import { today } from "../../lib/today.js";
import { logActivity } from "../activity/activity.service.js";
import { backfillUnlinkedEpargneExpenses } from "./savings-link.service.js";
import type { GoalEntry, GoalEntryType, SavingsGoal } from "@prisma/client";

type EntrySummaryRow = Pick<GoalEntry, "type" | "amountCents">;

function signedEntryCents(type: GoalEntryType, amountCents: number): number {
  return type === "contribution" ? amountCents : -amountCents;
}

/** GoalSummary.savedAmountCents (data-model.md): sum of a goal's own entries. */
function computeSavedAmountCents(entries: EntrySummaryRow[]): number {
  return entries.reduce((sum, entry) => sum + signedEntryCents(entry.type, entry.amountCents), 0);
}

/** GoalSummary (data-model.md Computation Algorithm): derived, never persisted. */
export function computeGoalSummary(
  targetAmountCents: number | null,
  targetDate: Date | null,
  entries: EntrySummaryRow[],
  today: Date
) {
  const savedAmountCents = computeSavedAmountCents(entries);
  if (targetAmountCents == null) {
    // Open-ended goal ("infinite" target): no percentage, never achieved, never overdue.
    return { savedAmountCents, progressPercent: null, achieved: false, overdue: false };
  }
  const progressPercent = Math.round((savedAmountCents / targetAmountCents) * 100);
  const achieved = savedAmountCents >= targetAmountCents;
  const overdue = targetDate != null && targetDate < today && !achieved;
  return { savedAmountCents, progressPercent, achieved, overdue };
}

/** SavingsGoal.isDefault (data-model.md): derived, never persisted on the goal itself. */
async function isDefaultGoal(foyerId: string, goalId: string): Promise<boolean> {
  const foyer = await prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } });
  return foyer.defaultSavingsGoalId === goalId;
}

/** GoalEntry.origin (data-model.md): "manual" unless the entry mirrors a transaction. */
function entryOrigin(entry: Pick<GoalEntry, "sourceTransactionId">): "manual" | "automatic" {
  return entry.sourceTransactionId == null ? "manual" : "automatic";
}

function toApi(goal: SavingsGoal, entries: EntrySummaryRow[], today: Date, isDefault: boolean) {
  const summary = computeGoalSummary(goal.targetAmountCents, goal.targetDate, entries, today);

  return {
    id: goal.id,
    foyerId: goal.foyerId,
    createdByUserId: goal.createdByUserId,
    name: goal.name,
    targetAmountCents: goal.targetAmountCents,
    targetDate: goal.targetDate ? goal.targetDate.toISOString().slice(0, 10) : null,
    ...summary,
    isDefault,
    version: goal.version,
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString()
  };
}

async function requireGoal(foyerId: string, goalId: string): Promise<SavingsGoal> {
  const existing = await prisma.savingsGoal.findUnique({ where: { id: goalId } });
  if (!existing || existing.foyerId !== foyerId) {
    throw new HttpError(404, "Cet objectif d'épargne est introuvable dans ce foyer.");
  }
  return existing;
}

export async function createGoal(
  foyerId: string,
  createdByUserId: string,
  input: { name: string; targetAmountCents?: number | null; targetDate?: Date | null }
) {
  const created = await prisma.$transaction(async (tx) => {
    const goal = await tx.savingsGoal.create({
      data: {
        foyerId,
        createdByUserId,
        name: input.name,
        targetAmountCents: input.targetAmountCents ?? null,
        targetDate: input.targetDate
      }
    });
    await logActivity(tx, {
      foyerId,
      actorUserId: createdByUserId,
      action: "created",
      subject: "savings_goal",
      details: { name: goal.name }
    });
    return goal;
  });
  return toApi(created, [], today(), false);
}

export async function listGoals(foyerId: string) {
  const [foyer, goals] = await Promise.all([
    prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } }),
    prisma.savingsGoal.findMany({
      where: { foyerId },
      orderBy: { createdAt: "asc" },
      include: { entries: { select: { type: true, amountCents: true } } }
    })
  ]);
  return goals.map((goal) =>
    toApi(goal, goal.entries, today(), goal.id === foyer.defaultSavingsGoalId)
  );
}

export async function recordEntry(
  foyerId: string,
  goalId: string,
  recordedByUserId: string,
  input: { type: GoalEntryType; amountCents: number; date: Date; note?: string },
  expectedVersion: number
) {
  const goal = await requireGoal(foyerId, goalId);

  if (input.type === "withdrawal") {
    const entries = await prisma.goalEntry.findMany({
      where: { goalId },
      select: { type: true, amountCents: true }
    });
    if (input.amountCents > computeSavedAmountCents(entries)) {
      throw new HttpError(
        400,
        "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif."
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.savingsGoal.updateMany({
      where: { id: goalId, foyerId, version: expectedVersion },
      data: { version: { increment: 1 } }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez."
      );
    }

    await tx.goalEntry.create({
      data: {
        goalId,
        foyerId,
        type: input.type,
        amountCents: input.amountCents,
        date: input.date,
        note: input.note,
        recordedByUserId
      }
    });

    await logActivity(tx, {
      foyerId,
      actorUserId: recordedByUserId,
      action: "updated",
      subject: "savings_goal",
      details: { name: goal.name, entryType: input.type, amountCents: input.amountCents }
    });

    return tx.savingsGoal.findUniqueOrThrow({
      where: { id: goalId },
      include: { entries: { select: { type: true, amountCents: true } } }
    });
  });

  return toApi(updated, updated.entries, today(), await isDefaultGoal(foyerId, goalId));
}

export async function editGoal(
  foyerId: string,
  actorUserId: string,
  goalId: string,
  expectedVersion: number,
  changes: Partial<{ name: string; targetAmountCents: number | null; targetDate: Date | null }>
) {
  await requireGoal(foyerId, goalId);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.savingsGoal.updateMany({
      where: { id: goalId, foyerId, version: expectedVersion },
      data: { ...changes, version: { increment: 1 } }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez."
      );
    }
    const goal = await tx.savingsGoal.findUniqueOrThrow({
      where: { id: goalId },
      include: { entries: { select: { type: true, amountCents: true } } }
    });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "savings_goal",
      details: { name: goal.name }
    });
    return goal;
  });
  return toApi(updated, updated.entries, today(), await isDefaultGoal(foyerId, goalId));
}

export async function deleteGoal(
  foyerId: string,
  actorUserId: string,
  goalId: string,
  expectedVersion: number
) {
  const goal = await requireGoal(foyerId, goalId);

  if (await isDefaultGoal(foyerId, goalId)) {
    throw new HttpError(
      400,
      "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer."
    );
  }

  await prisma.$transaction(async (tx) => {
    const result = await tx.savingsGoal.deleteMany({
      where: { id: goalId, foyerId, version: expectedVersion }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez."
      );
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "savings_goal",
      details: { name: goal.name }
    });
  });
}

export async function setDefaultGoal(
  foyerId: string,
  actorUserId: string,
  goalId: string,
  isDefault: boolean,
  expectedVersion: number
) {
  const goal = await requireGoal(foyerId, goalId);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.savingsGoal.updateMany({
      where: { id: goalId, foyerId, version: expectedVersion },
      data: { version: { increment: 1 } }
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez."
      );
    }

    if (isDefault) {
      await tx.foyer.update({ where: { id: foyerId }, data: { defaultSavingsGoalId: goalId } });
      await backfillUnlinkedEpargneExpenses(foyerId, goalId, tx);
    } else {
      // No-op if some other goal is already the default (FR-005's pointer is per-foyer,
      // not per-goal — nothing to clear unless it currently points at this one).
      await tx.foyer.updateMany({
        where: { id: foyerId, defaultSavingsGoalId: goalId },
        data: { defaultSavingsGoalId: null }
      });
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "savings_goal",
      details: { name: goal.name }
    });

    return tx.savingsGoal.findUniqueOrThrow({
      where: { id: goalId },
      include: { entries: { select: { type: true, amountCents: true } } }
    });
  });

  return toApi(updated, updated.entries, today(), isDefault);
}

export async function listEntries(foyerId: string, goalId: string) {
  await requireGoal(foyerId, goalId);

  const entries = await prisma.goalEntry.findMany({
    where: { goalId, foyerId },
    orderBy: { date: "asc" }
  });

  return entries.map((entry) => ({
    id: entry.id,
    goalId: entry.goalId,
    type: entry.type,
    amountCents: entry.amountCents,
    date: entry.date.toISOString().slice(0, 10),
    note: entry.note,
    recordedByUserId: entry.recordedByUserId,
    origin: entryOrigin(entry),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString()
  }));
}
