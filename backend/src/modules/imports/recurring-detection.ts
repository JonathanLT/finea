import type { RecurringFrequency } from "@prisma/client";
import { nextOccurrence, occurrenceAt } from "../recurring-rules/occurrence-dates.js";
import type { ParsedRow } from "./csv-parser.js";
import { labelKey } from "./label-classification.js";

export interface RecurringGroupSuggestion {
  key: string;
  accountId?: ParsedRow["accountId"];
  type: ParsedRow["type"];
  category: ParsedRow["category"];
  amountCents: number;
  /** The label that its rows share, without the dates and numbers that a bank adds to it. */
  note?: string;
  frequency: RecurringFrequency;
  rowNumbers: number[];
  startDate: string;
  lastDate: string;
}

const FREQUENCIES: RecurringFrequency[] = ["weekly", "monthly", "yearly"];

const DAY_MS = 24 * 3600 * 1000;
/** How far from its day a bank may book a due date: weekends and holidays. */
const SHIFT_MS = { weekly: DAY_MS, monthly: 4 * DAY_MS, yearly: 4 * DAY_MS };

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function lastDate(rows: ParsedRow[]): Date {
  return new Date(rows.reduce((latest, row) => Math.max(latest, row.date.getTime()), 0));
}

/** The regular steps that lead to the last row. */
function lastRun(sorted: ParsedRow[], frequency: RecurringFrequency, toleranceMs: number) {
  let run = [sorted[0]];
  for (const row of sorted.slice(1)) {
    // At month ends, a series either keeps its first date's day (31, 28, 31) or the previous
    // one's (31, 28, 28): both are one regular step apart.
    const previous = run[run.length - 1].date;
    const regular = [run[0].date, previous].some((anchor) => {
      const expected = nextOccurrence(anchor, frequency, previous);
      return Math.abs(expected.getTime() - row.date.getTime()) <= toleranceMs;
    });
    if (regular) run.push(row);
    else run = [row];
  }
  return run;
}

function sharedNote(run: ParsedRow[]): string | undefined {
  const [first] = run;
  if (run.every((row) => row.note === first.note)) return first.note;
  if (run.some((row) => labelKey(row) !== labelKey(first))) return undefined;
  return (
    first
      .note!.replace(/\S*\d\S*/g, "")
      .replace(/\s+/g, " ")
      .trim() || undefined
  );
}

/**
 * Groups rows by (type, category, amountCents) and qualifies a group once its 3+ last rows
 * (sorted by date) step by one frequency (research.md #4, FR-011). In a statement, the label takes
 * the place of the category, which is not chosen yet, and weekends move the dates (024).
 */
export function detectRecurringGroups(
  rows: ParsedRow[],
  isStatement = false,
  /** The last day that the source covers. */
  until = lastDate(rows)
): RecurringGroupSuggestion[] {
  const groups = new Map<string, ParsedRow[]>();
  for (const row of rows) {
    // shortcut: transfers are not suggested, add both accounts to the group when members ask for it.
    if (row.type === "transfer") continue;
    const account = row.accountId ? `|${row.accountId}` : "";
    const key = `${row.type}|${isStatement ? labelKey(row) : row.category}|${row.amountCents}${account}`;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const suggestions: RecurringGroupSuggestion[] = [];
  for (const [groupKey, groupRows] of groups) {
    if (groupRows.length < 3) continue;
    const sorted = [...groupRows].sort((a, b) => a.date.getTime() - b.date.getTime());

    for (const frequency of FREQUENCIES) {
      const toleranceMs = isStatement ? SHIFT_MS[frequency] : 0;
      const run = lastRun(sorted, frequency, toleranceMs);
      if (run.length >= 3) {
        const first = run[0];
        const last = run[run.length - 1];
        // The source goes on without it: a rule would bring back what has stopped.
        const next = occurrenceAt(first.date, frequency, run.length);
        if (next.getTime() + toleranceMs < until.getTime()) break;
        suggestions.push({
          key: `${groupKey}|${frequency}`,
          accountId: first.accountId,
          type: first.type,
          category: last.category,
          amountCents: first.amountCents,
          note: sharedNote(run),
          frequency,
          rowNumbers: run.map((r) => r.rowNumber),
          startDate: dateKey(first.date),
          lastDate: dateKey(last.date)
        });
        break;
      }
    }
  }
  return suggestions;
}
