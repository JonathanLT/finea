import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/httpError.js";

export function requireAuth<P>(req: Request<P>, _res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return next(new HttpError(401, "Veuillez vous connecter pour continuer."));
  }
  next();
}
