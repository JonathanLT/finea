import type { Account, Category, Foyer, FoyerRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import { logActivity } from "../activity/activity.service.js";

function toApi(
  { id, name, currency, openingBalanceCents, alertThresholdCents }: Foyer,
  myRole: FoyerRole,
  { categories, accounts }: { categories: Category[]; accounts: Account[] }
) {
  return {
    id,
    name,
    currency,
    openingBalanceCents,
    alertThresholdCents,
    myRole,
    /** The foyer's own, those it deleted included: past transactions still need their name. */
    categories: categories.map((category) => ({
      id: category.id,
      type: category.type,
      name: category.name,
      archived: category.archivedAt !== null
    })),
    /** Those besides the main one, those it deleted included (033). */
    accounts: accounts.map((account) => ({
      id: account.id,
      name: account.name,
      kind: account.kind,
      openingBalanceCents: account.openingBalanceCents,
      archived: account.archivedAt !== null
    }))
  };
}
const withLists = {
  categories: { orderBy: { createdAt: "asc" } },
  accounts: { orderBy: { createdAt: "asc" } }
} as const;

/** Also written in the refusal below. */
const MAX_ADMINISTERED = 5;

export async function createFoyer(userId: string, name: string, currency?: string) {
  const foyer = await prisma.$transaction(async (tx) => {
    // Two requests at once must not both be the last one allowed (045 FR-006).
    await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId} FOR UPDATE`;
    const administered = await tx.foyerMembership.count({ where: { userId, role: "admin" } });
    if (administered >= MAX_ADMINISTERED) {
      throw new HttpError(
        409,
        "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur."
      );
    }
    return tx.foyer.create({
      data: { name, currency, memberships: { create: { userId, role: "admin" } } }
    });
  });
  return toApi(foyer, "admin", { categories: [], accounts: [] });
}

/** For an admin. Changing the currency only relabels the amounts already recorded: none is converted. */
export async function updateFoyer(
  foyerId: string,
  actorUserId: string,
  changes: { name?: string; currency?: string }
) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.foyer.findUniqueOrThrow({ where: { id: foyerId } });
    const foyer = await tx.foyer.update({
      where: { id: foyerId },
      data: changes,
      include: withLists
    });
    if (foyer.name !== before.name || foyer.currency !== before.currency) {
      await logActivity(tx, {
        foyerId,
        actorUserId,
        action: "updated",
        subject: "foyer",
        details:
          foyer.currency !== before.currency ? { currency: foyer.currency } : { name: foyer.name }
      });
    }
    return toApi(foyer, "admin", foyer);
  });
}

/** For any member: the balance below which they all want to be told (047). */
export async function setAlertThreshold(
  foyerId: string,
  actorUserId: string,
  alertThresholdCents: number
) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.foyer.updateMany({
      where: { id: foyerId, NOT: { alertThresholdCents } },
      data: { alertThresholdCents }
    });
    if (count === 0) return;
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "foyer",
      details: { thresholdCents: alertThresholdCents }
    });
  });
}

export async function listMyFoyers(userId: string) {
  const memberships = await prisma.foyerMembership.findMany({
    where: { userId },
    include: { foyer: { include: withLists } },
    orderBy: { joinedAt: "asc" }
  });
  return memberships.map(({ foyer, role }) => toApi(foyer, role, foyer));
}

/** For an admin. Erases all that is about money; the members and the activity stay (041). */
export async function resetFoyer(foyerId: string, actorUserId: string) {
  await prisma.$transaction(async (tx) => {
    // Whatever another member records meanwhile waits: it comes after, whole, or is refused.
    await tx.$queryRaw`SELECT 1 FROM foyers WHERE id = ${foyerId} FOR UPDATE`;
    await tx.foyer.update({
      where: { id: foyerId },
      data: { openingBalanceCents: 0, alertThresholdCents: 0, defaultSavingsGoalId: null }
    });
    const where = { foyerId };
    await tx.savingsGoal.deleteMany({ where });
    await tx.transaction.deleteMany({ where });
    await tx.recurringRule.deleteMany({ where });
    await tx.importBatch.deleteMany({ where });
    await tx.categoryBudget.deleteMany({ where });
    await tx.category.deleteMany({ where });
    await tx.account.deleteMany({ where });
    // Otherwise an alert sent before would silence the same one about the new data.
    await tx.sentNotification.deleteMany({ where: { key: { startsWith: `${foyerId}:` } } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "foyer",
      details: { reset: true }
    });
  });
}

/**
 * FR-011: a foyer can only be deleted by an admin once they are its sole
 * remaining member — regardless of how many admins it has had.
 */
export async function deleteFoyer(foyerId: string, userId: string) {
  const memberCount = await prisma.foyerMembership.count({ where: { foyerId } });
  const membership = await prisma.foyerMembership.findUnique({
    where: { userId_foyerId: { userId, foyerId } }
  });
  if (membership?.role !== "admin") {
    throw new HttpError(403, "Seul un administrateur du foyer peut le supprimer.");
  }
  if (memberCount > 1) {
    throw new HttpError(
      409,
      "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression."
    );
  }
  await prisma.foyer.delete({ where: { id: foyerId } });
}

/**
 * FR-012: a foyer may never end up with members but no admin. A non-admin,
 * or an admin with at least one admin peer, can always leave; an admin who
 * is the foyer's only admin must promote someone else first, or delete the
 * foyer outright if they are also its sole remaining member.
 */
export async function leaveFoyer(foyerId: string, userId: string) {
  const membership = await prisma.foyerMembership.findUnique({
    where: { userId_foyerId: { userId, foyerId } }
  });
  if (!membership) {
    throw new HttpError(403, "Vous ne faites pas partie de ce foyer.");
  }
  const memberCount = await prisma.foyerMembership.count({ where: { foyerId } });
  if (memberCount === 1) {
    throw new HttpError(
      409,
      "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter."
    );
  }
  if (membership.role === "admin") {
    const adminCount = await prisma.foyerMembership.count({ where: { foyerId, role: "admin" } });
    if (adminCount === 1) {
      throw new HttpError(
        409,
        "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter."
      );
    }
  }
  await prisma.$transaction(async (tx) => {
    await tx.foyerMembership.delete({ where: { id: membership.id } });
    await logActivity(tx, {
      foyerId,
      actorUserId: userId,
      action: "left",
      subject: "member",
      details: {}
    });
  });
}
