import { formatAmount, formatDay, translate, type Language } from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { generateDueTransactionsForFoyer } from "../recurring-rules/generation.service.js";
import type { AccountId } from "../accounts/accounts.service.js";
import { collectDueOccurrences } from "../recurring-rules/occurrence-dates.js";
import type { Categories } from "../categories/categories.service.js";
import type { ParsedRow, ProblemRow } from "./csv-parser.js";

function dedupeKey(type: string, amountCents: number, date: Date, note: string | null | undefined) {
  return `${type}|${amountCents}|${date.toISOString().slice(0, 10)}|${note ?? ""}`;
}

/**
 * Flags a row as a duplicate when it exactly matches (type, amountCents, date, note) of
 * either an existing transaction in the foyer or an earlier row in the same file
 * (research.md #6, FR-013 — category is deliberately excluded).
 */
export async function detectDuplicates(
  foyerId: string,
  rows: ParsedRow[],
  language: Language
): Promise<ProblemRow[]> {
  if (rows.length === 0) return [];

  const dates = rows.map((r) => r.date).sort((a, b) => a.getTime() - b.getTime());
  const existing = await prisma.transaction.findMany({
    where: { foyerId, date: { gte: dates[0], lte: dates.at(-1) } },
    select: { type: true, amountCents: true, date: true, note: true }
  });
  const existingKeys = new Set(
    existing.map((t) => dedupeKey(t.type, t.amountCents, t.date, t.note))
  );

  const seenInFile = new Set<string>();
  const duplicates: ProblemRow[] = [];
  for (const row of rows) {
    const key = dedupeKey(row.type, row.amountCents, row.date, row.note);
    if (existingKeys.has(key)) {
      duplicates.push({
        rowNumber: row.rowNumber,
        reason: translate(language, "Une transaction identique existe déjà.")
      });
    } else if (seenInFile.has(key)) {
      duplicates.push({
        rowNumber: row.rowNumber,
        reason: translate(language, "Une ligne identique figure déjà plus haut dans ce fichier.")
      });
    } else {
      seenInFile.add(key);
    }
  }
  return duplicates;
}

const TOLERANCE_MS = 4 * 24 * 3600 * 1000;

export interface MissingOccurrence {
  id: string;
  label: string;
  amountCents: number;
  date: string;
}

/** What the foyer recorded between two dates, and what its recurring rules are about to record. */
async function knownBetween(foyerId: string, from: Date, to: Date) {
  await generateDueTransactionsForFoyer(foyerId, today());
  const [transactions, rules] = await Promise.all([
    prisma.transaction.findMany({ where: { foyerId, date: { gte: from, lte: to } } }),
    prisma.recurringRule.findMany({ where: { foyerId, active: true } })
  ]);
  const soon = new Date(today().getTime() + TOLERANCE_MS);
  const planned = rules.flatMap((rule) =>
    collectDueOccurrences(
      rule.startDate,
      rule.frequency,
      soon,
      rule.lastGeneratedUntil,
      rule.endDate
    ).map((date) => ({
      ...rule,
      id: `${rule.id} ${date.getTime()}`,
      recurringRuleId: rule.id,
      importBatchId: null,
      verified: false,
      date,
      planned: true
    }))
  );
  return [...transactions.map((t) => ({ ...t, planned: false })), ...planned];
}

/**
 * A statement repeats what the members already recorded, under another label and often a few days
 * later. Pairs each of its rows with a transaction of the same side and amount, the closest first;
 * a transaction answers for one row only, so that two identical purchases both count. One that came
 * from another file must have the very same date: the next statement may well hold the same fare.
 *
 * An occurrence that Finéa recorded by itself over the same days and that no row matches is reported
 * too: the bank may have taken another amount, which would then count on top of it. So are the
 * transactions that a row confirms and that nobody verified yet.
 */
export async function detectKnownTransactions(
  foyerId: string,
  rows: ParsedRow[],
  language: Language,
  currency: string,
  categories: Categories,
  /** Whose statement it is: the movements of the others are not on it. */
  accountId: AccountId
): Promise<{
  duplicates: ProblemRow[];
  missingOccurrences: MissingOccurrence[];
  confirmedIds: string[];
}> {
  if (rows.length === 0) return { duplicates: [], missingOccurrences: [], confirmedIds: [] };
  const times = rows.map((row) => row.date.getTime()).sort((a, b) => a - b);
  const known = (
    await knownBetween(
      foyerId,
      new Date(times[0] - TOLERANCE_MS),
      new Date(times.at(-1)! + TOLERANCE_MS)
    )
  ).flatMap((t) => {
    if (t.accountId === accountId) {
      return [{ ...t, side: t.type === "transfer" ? ("expense" as const) : t.type }];
    }
    // The other side of a transfer: money that comes in.
    return t.type === "transfer" && t.toAccountId === accountId
      ? [{ ...t, side: "income" as const }]
      : [];
  });
  const byAmount = new Map<string, typeof known>();
  for (const transaction of known) {
    const key = `${transaction.side}|${transaction.amountCents}`;
    const list = byAmount.get(key);
    if (list) list.push(transaction);
    else byAmount.set(key, [transaction]);
  }

  const pairs = rows
    .flatMap((row) =>
      (byAmount.get(`${row.type}|${row.amountCents}`) ?? []).map((transaction) => ({
        row,
        transaction,
        gap: Math.abs(row.date.getTime() - transaction.date.getTime()),
        renamed: Number(row.note !== (transaction.note ?? undefined))
      }))
    )
    .filter(({ transaction, gap }) => gap <= (transaction.importBatchId ? 0 : TOLERANCE_MS))
    .sort(
      (a, b) =>
        a.gap - b.gap ||
        a.renamed - b.renamed ||
        a.row.date.getTime() - b.row.date.getTime() ||
        a.transaction.date.getTime() - b.transaction.date.getTime()
    );

  const matches = new Map<ParsedRow, (typeof known)[number]>();
  const taken = new Set<string>();
  for (const { row, transaction } of pairs) {
    if (matches.has(row) || taken.has(transaction.id)) continue;
    matches.set(row, transaction);
    taken.add(transaction.id);
  }

  const nameOf = (transaction: (typeof known)[number]) =>
    transaction.note ?? categories.label(language, transaction.category);

  const missingOccurrences = known
    .filter(
      (t) =>
        t.recurringRuleId &&
        !(t.importBatchId || t.planned || t.verified || taken.has(t.id)) &&
        t.date.getTime() >= times[0] &&
        t.date.getTime() <= times.at(-1)!
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((t) => ({
      id: t.id,
      label: nameOf(t),
      amountCents: t.amountCents,
      date: t.date.toISOString().slice(0, 10)
    }));

  const duplicates = rows.flatMap((row) => {
    const transaction = matches.get(row);
    if (!transaction) return [];
    const reason = translate(
      language,
      transaction.planned
        ? "« {label} », {amount}, est déjà prévue au {date} sous « {note} »."
        : "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».",
      {
        label: row.note ?? categories.label(language, transaction.category),
        amount: formatAmount(language, currency, row.amountCents),
        date: formatDay(language, transaction.date),
        note: nameOf(transaction)
      }
    );
    return [{ rowNumber: row.rowNumber, reason }];
  });
  const confirmedIds = [...matches.values()]
    .filter((t) => !(t.planned || t.verified))
    .map((t) => t.id);
  return { duplicates, missingOccurrences, confirmedIds };
}
