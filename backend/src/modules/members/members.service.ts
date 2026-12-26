import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import { displayName } from "../../lib/people.js";
import { logActivity } from "../activity/activity.service.js";

export async function listMembers(foyerId: string, callerUserId: string) {
  const memberships = await prisma.foyerMembership.findMany({
    where: { foyerId },
    include: { user: true },
    orderBy: { joinedAt: "asc" }
  });
  return memberships.map((m) => ({
    userId: m.userId,
    email: m.user.email,
    firstName: m.user.firstName,
    lastName: m.user.lastName,
    pictureUrl: m.user.pictureUrl,
    role: m.role,
    joinedAt: m.joinedAt,
    isMe: m.userId === callerUserId
  }));
}

/**
 * Removes another member, admin or not (FR-010). The caller can never target
 * themselves here — a foyer always keeps at least one admin (FR-012) because
 * the admin performing the removal stays in the foyer.
 */
export async function removeMember(foyerId: string, callerUserId: string, targetUserId: string) {
  if (callerUserId === targetUserId) {
    throw new HttpError(403, "Pour partir, utilisez le bouton Quitter le foyer.");
  }
  const target = await prisma.foyerMembership.findUnique({
    where: { userId_foyerId: { userId: targetUserId, foyerId } },
    include: { user: true }
  });
  if (!target) {
    throw new HttpError(404, "Cette personne ne fait pas partie de ce foyer.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.foyerMembership.delete({ where: { id: target.id } });
    await logActivity(tx, {
      foyerId,
      actorUserId: callerUserId,
      action: "removed",
      subject: "member",
      details: { name: displayName(target.user) }
    });
  });
}

/**
 * Promotes a member to admin (FR-010). Never touches the caller's own row, so
 * a foyer may end up with several admins at once (FR-009).
 */
export async function promoteToAdmin(foyerId: string, callerUserId: string, targetUserId: string) {
  if (callerUserId === targetUserId) {
    throw new HttpError(403, "Vous ne pouvez pas modifier votre propre rôle.");
  }
  const target = await prisma.foyerMembership.findUnique({
    where: { userId_foyerId: { userId: targetUserId, foyerId } },
    include: { user: true }
  });
  if (!target) {
    throw new HttpError(404, "Cette personne ne fait pas partie de ce foyer.");
  }

  const updatedTarget = await prisma.$transaction(async (tx) => {
    const membership = await tx.foyerMembership.update({
      where: { id: target.id },
      data: { role: "admin" },
      include: { user: true }
    });
    await logActivity(tx, {
      foyerId,
      actorUserId: callerUserId,
      action: "updated",
      subject: "member",
      details: { name: displayName(membership.user) }
    });
    return membership;
  });

  return {
    userId: updatedTarget.userId,
    email: updatedTarget.user.email,
    firstName: updatedTarget.user.firstName,
    lastName: updatedTarget.user.lastName,
    pictureUrl: updatedTarget.user.pictureUrl,
    role: updatedTarget.role,
    joinedAt: updatedTarget.joinedAt,
    isMe: false
  };
}
