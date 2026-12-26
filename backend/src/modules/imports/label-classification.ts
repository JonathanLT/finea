import type { TransactionType } from "@prisma/client";
import { fold } from "../../lib/fold.js";
import { prisma } from "../../lib/prisma.js";
import type { Categories } from "../categories/categories.service.js";
import type { ParsedRow } from "./csv-parser.js";
import { DEFAULT_CATEGORY } from "./statement-parser.js";

/** The same for "CB CARREFOUR 24/12/26" and "CB Carrefour 21/11/26": banks add dates and numbers. */
export function labelKey({ type, note }: { type: TransactionType; note?: string | null }): string {
  const text = fold(note ?? "");
  const words = text.replace(/\S*\d\S*/g, " ").match(/\p{L}+/gu);
  return `${type}|${words?.join(" ") ?? text}`;
}

/** The category that the foyer last gave to each label; the default ones mean "not sorted". */
async function learnedCategories(foyerId: string, categories: Categories) {
  const transactions = await prisma.transaction.findMany({
    where: {
      foyerId,
      note: { not: null },
      category: { notIn: Object.values(DEFAULT_CATEGORY) }
    },
    orderBy: { updatedAt: "asc" },
    select: { type: true, note: true, category: true }
  });
  return new Map(
    transactions
      .filter((t) => categories.isActive(t.category))
      .map((t) => [labelKey(t), t.category])
  );
}

export interface LabelGroup {
  key: string;
  /** As written on the first of its rows. */
  label: string;
  type: TransactionType;
  category: string;
  /** Whether the foyer or the file already gave it a category. */
  known: boolean;
  count: number;
  amountCents: number;
}

/**
 * Gives each row of a statement the category chosen for its label, else the last one the foyer gave
 * it, else the file's own. Returns the labels, those that nothing sorts first.
 */
export async function classifyRows(
  foyerId: string,
  rows: ParsedRow[],
  chosen: Record<string, string>,
  categories: Categories
): Promise<LabelGroup[]> {
  const learned = await learnedCategories(foyerId, categories);
  const groups = new Map<string, LabelGroup>();
  for (const row of rows) {
    const key = labelKey(row);
    const found = learned.get(key) ?? row.category;
    const group = groups.get(key) ?? {
      key,
      label: row.note ?? "",
      type: row.type,
      category: chosen[key] ?? found,
      known: found !== DEFAULT_CATEGORY[row.type],
      count: 0,
      amountCents: 0
    };
    categories.assertMatches(row.type, group.category);
    row.category = group.category;
    group.count++;
    group.amountCents += row.amountCents;
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.known) - Number(b.known) || b.amountCents - a.amountCents
  );
}
