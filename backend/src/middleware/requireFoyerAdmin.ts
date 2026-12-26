import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/httpError.js";

/** Must run after requireFoyerMember, which populates req.foyerMembership. */
export function requireFoyerAdmin<P>(req: Request<P>, _res: Response, next: NextFunction) {
  if (req.foyerMembership?.role !== "admin") {
    return next(new HttpError(403, "Cette action est réservée aux administrateurs du foyer."));
  }
  next();
}
