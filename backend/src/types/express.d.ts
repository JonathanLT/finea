import type { FoyerRole } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      foyerMembership?: { role: FoyerRole };
      /** Stashed by the /api/foyers/:foyerId middleware in app.ts — req.params is reset by
       *  Express once an error bubbles past the matching router, so errorHandler.ts cannot
       *  read req.params.foyerId directly (017-production-observability FR-005). */
      observabilityFoyerId?: string;
    }
  }
}

export {};
