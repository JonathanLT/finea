import type { Prisma } from "@prisma/client";
import { HttpError } from "../../lib/httpError.js";
import { prisma } from "../../lib/prisma.js";

const HOUR_MS = 60 * 60 * 1000;
const WINDOW_MS = 24 * HOUR_MS;
const PER_MEMBER = 10;
const PER_ADDRESS = 3;

/** When the window that is full lets another one through; null when it is not full. */
async function freeAt(
  tx: Prisma.TransactionClient,
  where: Prisma.InvitationSendWhereInput,
  limit: number
) {
  const oldest = await tx.invitationSend.findFirst({
    where: { ...where, sentAt: { gt: new Date(Date.now() - WINDOW_MS) } },
    orderBy: { sentAt: "desc" },
    skip: limit - 1
  });
  return oldest && oldest.sentAt.getTime() + WINDOW_MS;
}

const hoursUntil = (time: number) => Math.ceil((time - Date.now()) / HOUR_MS);

/**
 * Counts an email about to leave, or refuses it, in the transaction that changes the invitation (045).
 * Resolves to what `uncountInvitation` takes.
 */
export async function countInvitation(
  tx: Prisma.TransactionClient,
  userId: string,
  address: string
) {
  // Two requests at once must not both be the last one allowed. Invitations are rare.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('invitation_sends'))`;
  const email = address.toLowerCase();
  const memberFreeAt = await freeAt(tx, { userId }, PER_MEMBER);
  if (memberFreeAt) {
    throw new HttpError(
      429,
      "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.",
      { count: hoursUntil(memberFreeAt) }
    );
  }
  const addressFreeAt = await freeAt(tx, { email }, PER_ADDRESS);
  if (addressFreeAt) {
    throw new HttpError(
      429,
      "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.",
      { count: hoursUntil(addressFreeAt) }
    );
  }
  const { id } = await tx.invitationSend.create({ data: { userId, email, sentAt: new Date() } });
  return id;
}

/** The email did not leave: the member is asked to try again. */
export async function uncountInvitation(id: string) {
  await prisma.invitationSend.deleteMany({ where: { id } });
}

/** Called every hour: past the window, who invited whom is nobody's business. */
export async function forgetOldSends() {
  await prisma.invitationSend.deleteMany({
    where: { sentAt: { lte: new Date(Date.now() - WINDOW_MS) } }
  });
}
