import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";

/**
 * Loads the caller's FoyerMembership for :foyerId and attaches its role to
 * req.foyerMembership. Must run after requireAuth.
 */
export async function requireFoyerMember<P extends { foyerId: string }>(
  req: Request<P>,
  _res: Response,
  next: NextFunction
) {
  try {
    const membership = await prisma.foyerMembership.findUnique({
      where: { userId_foyerId: { userId: req.session.userId!, foyerId: req.params.foyerId } }
    });
    if (!membership) {
      return next(new HttpError(403, "Vous ne faites pas partie de ce foyer."));
    }
    req.foyerMembership = { role: membership.role };
    next();
  } catch (err) {
    next(err);
  }
}
