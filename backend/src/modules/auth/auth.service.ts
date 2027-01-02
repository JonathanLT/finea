import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/httpError.js";
import type { GooglePayload } from "../../lib/googleAuth.js";
import { maySignUp } from "./sign-up.js";
import { deleteFoyer, leaveFoyer } from "../foyers/foyers.service.js";
import type { User } from "@prisma/client";

type ProfileChanges = Partial<
  Pick<
    User,
    "firstName" | "lastName" | "language" | "notifyUpcoming" | "notifyAlerts" | "notifyMonthly"
  >
>;

/** The only user fields that ever leave the API — never the password hash. */
export function toProfile(user: User) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    pictureUrl: user.pictureUrl,
    language: user.language,
    notifyUpcoming: user.notifyUpcoming,
    notifyAlerts: user.notifyAlerts,
    notifyMonthly: user.notifyMonthly
  };
}

/**
 * Resolves a verified Google sign-in to a user: by its permanent googleId first; failing
 * that, by a one-time email bridge onto a pre-existing, not-yet-linked account (FR-005a);
 * otherwise creates a new account. `payload.email` has already been confirmed by Google
 * (googleAuth.ts) before this is ever called. `invited`: they hold a valid invitation (045).
 */
export async function findOrLinkOrCreateGoogleUser(payload: GooglePayload, invited = false) {
  // Google only gives the photo here: each sign-in brings the current one.
  const pictureUrl = payload.pictureUrl ?? null;
  const byGoogleId = await prisma.user.findUnique({ where: { googleId: payload.googleId } });
  if (byGoogleId) {
    return prisma.user.update({ where: { id: byGoogleId.id }, data: { pictureUrl } });
  }

  const byEmail = await prisma.user.findUnique({ where: { email: payload.email } });
  if (byEmail && !byEmail.googleId) {
    return prisma.user.update({
      where: { id: byEmail.id },
      data: { googleId: payload.googleId, pictureUrl }
    });
  }
  // The address now belongs to another Google account (a mailbox recreated by its provider):
  // linking it would hand that person someone else's household.
  if (byEmail) throw new HttpError(409, "La connexion avec Google a échoué.");

  // Its status alone tells the sign-in page which refusal it is.
  if (!invited && !maySignUp(payload.email)) {
    throw new HttpError(403, "La connexion avec Google a échoué.");
  }
  return prisma.user.create({
    data: {
      googleId: payload.googleId,
      email: payload.email,
      firstName: payload.firstName,
      lastName: payload.lastName,
      pictureUrl
    }
  });
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new HttpError(401, "Veuillez vous connecter pour continuer.");
  }
  return toProfile(user);
}

export async function updateProfile(userId: string, changes: ProfileChanges) {
  return toProfile(await prisma.user.update({ where: { id: userId }, data: changes }));
}

/**
 * Deletes the foyers that the member is alone in, leaves the others, then erases who they were. The
 * row itself stays, without a name: what they recorded in a shared foyer still belongs to it.
 */
export async function deleteAccount(userId: string) {
  const { email, memberships } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { memberships: { include: { foyer: { include: { memberships: true } } } } }
  });
  // For all of them before touching any: a refusal must leave everything as it was.
  const orphan = memberships.find(
    ({ foyer }) =>
      foyer.memberships.length > 1 &&
      !foyer.memberships.some((m) => m.role === "admin" && m.userId !== userId)
  );
  if (orphan) {
    throw new HttpError(
      409,
      "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.",
      { name: orphan.foyer.name }
    );
  }
  for (const { foyerId, foyer } of memberships) {
    await (foyer.memberships.length > 1 ? leaveFoyer : deleteFoyer)(foyerId, userId);
  }
  await prisma.$transaction([
    prisma.invitation.deleteMany({
      where: { OR: [{ invitedByUserId: userId }, { email, status: "accepted" }] }
    }),
    prisma.sentNotification.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        email: `${userId}@compte-supprime.invalid`,
        googleId: null,
        passwordHash: null,
        // What the exports of a shared foyer show in its place.
        firstName: "—",
        lastName: null,
        pictureUrl: null,
        language: null,
        notifyUpcoming: false,
        notifyAlerts: false,
        notifyMonthly: false
      }
    })
  ]);
}

/** `endpoint` is where the current device receives its notifications, if it does (038). */
export async function endOtherSessions(
  userId: string,
  currentSessionId: string,
  endpoint?: string
) {
  // This table is connect-pg-simple's own: it is not in the Prisma schema.
  await prisma.$executeRaw`DELETE FROM session WHERE sess->>'userId' = ${userId} AND sid <> ${currentSessionId}`;
  await prisma.pushSubscription.deleteMany({ where: { userId, NOT: { endpoint } } });
}
