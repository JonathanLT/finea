import { HttpError } from "../../lib/httpError.js";
import { prisma } from "../../lib/prisma.js";
import { logActivity } from "../activity/activity.service.js";
import { captureSignalement } from "../observability/signalements.service.js";
import { toActivityDetails } from "../transactions/transactions.service.js";
import type { ActivityAction, Prisma } from "@prisma/client";

/** First bytes of each accepted type, in hexadecimal: a file's name proves nothing. */
const SIGNATURES = {
  "image/jpeg": "ffd8ff",
  "image/png": "89504e470d0a1a0a",
  "application/pdf": "255044462d"
};

function contentTypeOf(data: Buffer) {
  const start = data.toString("hex", 0, 8);
  return Object.entries(SIGNATURES).find(([, signature]) => start.startsWith(signature))?.[0];
}

const MB = 1024 * 1024;
const foyerLimit = () => (Number(process.env.RECEIPTS_FOYER_MB) || 200) * MB;
const totalLimit = () => (Number(process.env.RECEIPTS_TOTAL_MB) || 1024) * MB;

/** In bytes, without the receipt about to be replaced. PostgreSQL knows a size without reading the file. */
async function usage(client: Prisma.TransactionClient, foyerId: string, exceptId = "") {
  const [{ foyer, total }] = await client.$queryRaw<{ foyer: number; total: number }[]>`
    SELECT coalesce(sum(octet_length(r.data)) FILTER (WHERE t."foyerId" = ${foyerId}), 0)::float8 AS foyer,
      coalesce(sum(octet_length(r.data)), 0)::float8 AS total
    FROM receipts r JOIN transactions t ON t.id = r."transactionId"
    WHERE t.id <> ${exceptId}`;
  return { foyer, total };
}

export async function getReceiptUsage(foyerId: string) {
  const { foyer } = await usage(prisma, foyerId);
  return { usedBytes: foyer, limitBytes: foyerLimit() };
}

/** Attaches a receipt, in place of the one the transaction may already have (FR-004). */
export async function saveReceipt(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  fileName: string,
  data: Buffer
) {
  const contentType = contentTypeOf(data);
  if (!contentType) {
    throw new HttpError(
      400,
      "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF."
    );
  }
  let installationIsFull = false;
  try {
    await changeAndLog(foyerId, actorUserId, transactionId, async (tx) => {
      // One at a time for all the foyers: two at once must not both take the last room (045).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('receipts'))`;
      const { foyer, total } = await usage(tx, foyerId, transactionId);
      if (foyer + data.length > foyerLimit()) {
        throw new HttpError(
          409,
          "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger."
        );
      }
      installationIsFull = total + data.length > totalLimit();
      if (installationIsFull) {
        throw new HttpError(
          409,
          "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur."
        );
      }
      const { count } = await tx.receipt.deleteMany({ where: { transactionId } });
      await tx.receipt.create({
        data: { transactionId, fileName, contentType, data: new Uint8Array(data) },
        select: { transactionId: true }
      });
      return count > 0 ? "updated" : "created";
    });
  } catch (err) {
    // Here, not above: it would be undone with the transaction.
    if (installationIsFull) {
      await captureSignalement({
        severity: "erreur",
        operation: "receipts.full",
        detail: "The receipts reached RECEIPTS_TOTAL_MB",
        errorType: "QuotaError"
      });
    }
    throw err;
  }
}

export async function deleteReceipt(foyerId: string, actorUserId: string, transactionId: string) {
  await changeAndLog(foyerId, actorUserId, transactionId, async (tx) => {
    const { count } = await tx.receipt.deleteMany({ where: { transactionId } });
    if (count === 0) throw new HttpError(404, "Cette transaction n'a pas de justificatif.");
    return "deleted";
  });
}

export async function getReceipt(foyerId: string, transactionId: string) {
  const receipt = await prisma.receipt.findFirst({
    where: { transactionId, transaction: { foyerId } }
  });
  if (!receipt) throw new HttpError(404, "Cette transaction n'a pas de justificatif.");
  return receipt;
}

async function changeAndLog(
  foyerId: string,
  actorUserId: string,
  transactionId: string,
  change: (tx: Prisma.TransactionClient) => Promise<ActivityAction>
) {
  await prisma.$transaction(async (tx) => {
    const transaction = await tx.transaction.findFirst({ where: { id: transactionId, foyerId } });
    if (!transaction) {
      throw new HttpError(404, "Cette transaction est introuvable dans ce foyer.");
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: await change(tx),
      subject: "receipt",
      details: toActivityDetails(transaction)
    });
  });
}
