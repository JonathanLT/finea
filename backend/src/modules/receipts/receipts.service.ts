import { HttpError } from "../../lib/httpError.js";
import { prisma } from "../../lib/prisma.js";
import { logActivity } from "../activity/activity.service.js";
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
  await changeAndLog(foyerId, actorUserId, transactionId, async (tx) => {
    const { count } = await tx.receipt.deleteMany({ where: { transactionId } });
    await tx.receipt.create({
      data: { transactionId, fileName, contentType, data: new Uint8Array(data) },
      select: { transactionId: true }
    });
    return count > 0 ? "updated" : "created";
  });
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
