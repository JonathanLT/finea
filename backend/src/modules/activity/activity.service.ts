import type { ActivityAction, ActivitySubject, Prisma } from "@prisma/client";
import { displayName } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";

interface NewActivity {
  foyerId: string;
  actorUserId: string;
  action: ActivityAction;
  subject: ActivitySubject;
  /** What identifies the element, on its own, once it is gone (FR-005). */
  details: Prisma.InputJsonObject;
}

/** Call it with the client of the transaction that makes the change: both happen, or neither. */
export async function logActivity(
  client: Prisma.TransactionClient,
  { actorUserId, ...entry }: NewActivity
) {
  const actor = await client.user.findUniqueOrThrow({ where: { id: actorUserId } });
  await client.activityEntry.create({ data: { ...entry, actorName: displayName(actor) } });
}

const PAGE_SIZE = 30;

/** Newest first (FR-009). `before` is the createdAt of the last entry already shown. */
export async function listActivity(foyerId: string, before?: Date) {
  const entries = await prisma.activityEntry.findMany({
    where: { foyerId, createdAt: { lt: before } },
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE + 1
  });
  return {
    entries: entries.slice(0, PAGE_SIZE).map(({ foyerId: _foyerId, ...entry }) => entry),
    hasMore: entries.length > PAGE_SIZE
  };
}
