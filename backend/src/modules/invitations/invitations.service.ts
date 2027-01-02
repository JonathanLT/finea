import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import { generateInvitationToken, hashInvitationToken } from "../../lib/invitationToken.js";
import { FRONTEND_ORIGIN } from "../../lib/frontendOrigin.js";
import { translate, type Language } from "../../lib/i18n.js";
import { displayName } from "../../lib/people.js";
import { logActivity } from "../activity/activity.service.js";
import { findOrLinkOrCreateGoogleUser } from "../auth/auth.service.js";
import { countInvitation, uncountInvitation } from "./invitation-limits.js";
import { sendNow } from "../notifications/notifications.service.js";
import type { GooglePayload } from "../../lib/googleAuth.js";

/**
 * FR-002: admin-only invite by email, with at most one pending invitation
 * per (foyerId, email) — re-inviting refreshes the existing row instead of
 * creating a duplicate (data-model.md).
 */
export async function createOrRefreshInvitation(
  foyerId: string,
  email: string,
  invitedByUserId: string,
  language: Language
) {
  const existingMember = await prisma.foyerMembership.findFirst({
    where: { foyerId, user: { email } }
  });
  if (existingMember) {
    throw new HttpError(409, "Cette personne fait déjà partie du foyer.");
  }

  const foyer = await prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } });
  const { token, tokenHash, expiresAt } = generateInvitationToken();

  const existingPending = await prisma.invitation.findFirst({
    where: { foyerId, email, status: "pending" }
  });

  const { invitation, sendId } = await prisma.$transaction(async (tx) => {
    const sendId = await countInvitation(tx, invitedByUserId, email);
    await logActivity(tx, {
      foyerId,
      actorUserId: invitedByUserId,
      action: "invited",
      subject: "member",
      details: { name: email }
    });
    const invitation = await (existingPending
      ? tx.invitation.update({
          where: { id: existingPending.id },
          data: { tokenHash, expiresAt, invitedByUserId }
        })
      : tx.invitation.create({
          data: { foyerId, email, invitedByUserId, tokenHash, expiresAt }
        }));
    return { invitation, sendId };
  });

  // The invited person's language is unknown: the one of whoever invites them is the best guess.
  const inviter = await prisma.user.findUniqueOrThrow({ where: { id: invitedByUserId } });
  await sendNow(
    "invitations.send",
    email,
    {
      language,
      subject: translate(language, "{email} vous invite à participer au foyer {foyer}", {
        email: inviter.email,
        foyer: foyer.name
      }),
      replyTo: inviter.email,
      body: [
        translate(
          language,
          "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».",
          { name: displayName(inviter), foyer: foyer.name }
        ),
        translate(language, "Ce lien expire dans 7 jours.")
      ],
      action: {
        label: translate(language, "Rejoindre le foyer"),
        url: `${FRONTEND_ORIGIN}/invitations/${token}`
      }
    },
    foyerId
  ).catch(async (err) => {
    await uncountInvitation(sendId);
    throw err;
  });

  return invitation;
}

/** Those that can still be accepted, for the admins to send again or cancel (FR-010). */
export async function listPendingInvitations(foyerId: string) {
  return prisma.invitation.findMany({
    where: { foyerId, status: "pending", expiresAt: { gt: new Date() } },
    select: { id: true, email: true, expiresAt: true },
    orderBy: { createdAt: "asc" }
  });
}

export async function cancelInvitation(foyerId: string, invitationId: string) {
  const invitation = await prisma.invitation.findUnique({ where: { id: invitationId } });
  if (!invitation || invitation.foyerId !== foyerId) {
    throw new HttpError(404, "Cette invitation est introuvable.");
  }
  await prisma.invitation.update({
    where: { id: invitationId },
    data: { status: "cancelled" }
  });
}

function isLive(invitation: { status: string; expiresAt: Date }): boolean {
  return invitation.status === "pending" && invitation.expiresAt.getTime() > Date.now();
}

export async function getInvitationPreview(token: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    include: { foyer: true }
  });
  if (!invitation) {
    throw new HttpError(404, "Cette invitation est introuvable. Vérifiez le lien reçu par email.");
  }
  if (invitation.status === "pending" && invitation.expiresAt.getTime() <= Date.now()) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: "expired" } });
    invitation.status = "expired";
  }
  if (!isLive(invitation)) {
    throw new HttpError(
      410,
      "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer."
    );
  }
  return {
    foyerName: invitation.foyer.name,
    invitedEmail: invitation.email,
    status: invitation.status
  };
}

/**
 * FR-003 / FR-008: accepting adds a membership without touching any foyer
 * the person already belongs to. When unauthenticated, the Google account
 * used to sign in must match the invited email.
 */
export async function acceptInvitation(
  token: string,
  callerUserId: string | undefined,
  googlePayload: GooglePayload | undefined
) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    include: { foyer: true }
  });
  if (!invitation) {
    throw new HttpError(404, "Cette invitation est introuvable. Vérifiez le lien reçu par email.");
  }
  if (invitation.status === "pending" && invitation.expiresAt.getTime() <= Date.now()) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: "expired" } });
    invitation.status = "expired";
  }
  if (!isLive(invitation)) {
    throw new HttpError(
      410,
      "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer."
    );
  }

  let userId = callerUserId;
  if (!userId) {
    if (!googlePayload || googlePayload.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new HttpError(
        403,
        "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.",
        { email: invitation.email }
      );
    }
    userId = (await findOrLinkOrCreateGoogleUser(googlePayload, true)).id;
  }
  const existingMembership = await prisma.foyerMembership.findUnique({
    where: { userId_foyerId: { userId, foyerId: invitation.foyerId } }
  });
  if (existingMembership) {
    throw new HttpError(409, "Vous faites déjà partie de ce foyer.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.foyerMembership.create({
      data: { userId, foyerId: invitation.foyerId, role: "member" }
    });
    await tx.invitation.update({ where: { id: invitation.id }, data: { status: "accepted" } });
    await logActivity(tx, {
      foyerId: invitation.foyerId,
      actorUserId: userId,
      action: "joined",
      subject: "member",
      details: {}
    });
  });

  return { id: invitation.foyer.id, name: invitation.foyer.name, userId };
}
