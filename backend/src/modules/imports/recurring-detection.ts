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

export const SALARY = "salaire";

const FREQUENCIES: RecurringFrequency[] = ["weekly", "monthly", "yearly"];

const DAY_MS = 24 * 3600 * 1000;
/** How far from its day a bank may book a due date: weekends and holidays. */
const SHIFT_MS = { weekly: DAY_MS, monthly: 4 * DAY_MS, yearly: 4 * DAY_MS };
const NO_SHIFT = { weekly: 0, monthly: 0, yearly: 0 };

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function lastDate(rows: ParsedRow[]): Date {
  return new Date(rows.reduce((latest, row) => Math.max(latest, row.date.getTime()), 0));
}

type IsNextStep = (row: ParsedRow, run: ParsedRow[]) => boolean;

/** The regular steps that lead to the last row. */
function lastRun(sorted: ParsedRow[], isNextStep: IsNextStep) {
  let run = [sorted[0]];
  for (const row of sorted.slice(1)) {
    if (isNextStep(row, run)) run.push(row);
    else run = [row];
  }
  return run;
}

const onDueDate =
  (frequency: RecurringFrequency, toleranceMs: number): IsNextStep =>
  (row, run) => {
    // At month ends, a series either keeps its first date's day (31, 28, 31) or the previous
    // one's (31, 28, 28): both are one regular step apart.
    const previous = run[run.length - 1].date;
    return [run[0].date, previous].some((anchor) => {
      const expected = nextOccurrence(anchor, frequency, previous);
      return Math.abs(expected.getTime() - row.date.getTime()) <= toleranceMs;
    });
  };

const monthIndex = ({ date }: ParsedRow) => date.getUTCFullYear() * 12 + date.getUTCMonth();

/** Once in each calendar month, whatever the day: members do not always write it down. */
const inNextMonth: IsNextStep = (row, run) =>
  monthIndex(row) === monthIndex(run[run.length - 1]) + 1;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** Of the last three: neither a bonus nor an old salary. */
const usualAmount = (run: ParsedRow[]) => median(run.slice(-3).map((row) => row.amountCents));

/** The first month of the run, on the day where it lately falls. */
function usualStart(run: ParsedRow[]): Date {
  const { date } = run[0];
  const day = median(run.slice(-5).map((row) => row.date.getUTCDate()));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
  return new Date(lastDay.setUTCDate(Math.min(day, lastDay.getUTCDate())));
}

/** The same commitment, a little dearer or cheaper; more would be everyday spending. */
export const isCloseAmount = (cents: number, usualCents: number) =>
  Math.abs(cents - usualCents) <= usualCents / 10;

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
 * Finds the rows whose 3+ last ones step by one frequency (research.md #4, FR-011).
 *
 * Until the member has chosen the categories of a statement, only its labels and amounts count.
 * Otherwise a fixed charge is first a label that comes back once a month at about the same amount,
 * a salary at any amount; then a label with several fixed amounts; then, whatever the labels, a
 * category and an amount on exact dates.
 */
export function detectRecurringGroups(
  rows: ParsedRow[],
  isStatement = false,
  /** The last day that the source covers. */
  until = lastDate(rows),
  categoriesAreFinal = !isStatement
): RecurringGroupSuggestion[] {
  // shortcut: transfers are not suggested, add both accounts to the group when members ask for it.
  const candidates = rows.filter((row) => row.type !== "transfer");
  if (!categoriesAreFinal) {
    return suggestGroups(candidates, (row) => `${labelKey(row)}|${row.amountCents}`, until);
  }

  const suggestions: RecurringGroupSuggestion[] = [];
  const found = new Set<number>();
  const search = (keyOf: KeyOf, options: SearchOptions) => {
    const left = candidates.filter((row) => !found.has(row.rowNumber));
    for (const group of suggestGroups(left, keyOf, until, options)) {
      suggestions.push(group);
      group.rowNumbers.forEach((rowNumber) => found.add(rowNumber));
    }
  };

  search((row) => row.note && `label|${labelKey(row)}`, {
    frequencies: ["monthly"],
    anyDay: true,
    accepts: (run) =>
      run[run.length - 1].category === SALARY ||
      run.slice(-3).every((row) => isCloseAmount(row.amountCents, usualAmount(run)))
  });

  const lastMonths = new Map<string, number>();
  for (const row of candidates) {
    const label = labelKey(row);
    lastMonths.set(label, Math.max(lastMonths.get(label) ?? 0, monthIndex(row)));
  }
  search((row) => row.note && `${labelKey(row)}|${row.category}|${row.amountCents}`, {
    anyDay: true,
    // The label goes on at another amount: a rule would bring back the old one.
    accepts: (run) => {
      const last = run[run.length - 1];
      return lastMonths.get(labelKey(last)) === monthIndex(last);
    }
  });

  search((row) => `${row.type}|${row.category}|${row.amountCents}`, { shiftMs: NO_SHIFT });
  return suggestions;
}

/** Rows of an empty key are left out. */
type KeyOf = (row: ParsedRow) => string | undefined;

interface SearchOptions {
  frequencies?: RecurringFrequency[];
  shiftMs?: typeof SHIFT_MS;
  /** Whether once in each calendar month is enough. */
  anyDay?: boolean;
  accepts?: (run: ParsedRow[]) => boolean;
}

function suggestGroups(
  rows: ParsedRow[],
  keyOf: KeyOf,
  until: Date,
  {
    frequencies = FREQUENCIES,
    shiftMs = SHIFT_MS,
    anyDay = false,
    accepts = () => true
  }: SearchOptions = {}
): RecurringGroupSuggestion[] {
  const groups = new Map<string, ParsedRow[]>();
  for (const row of rows) {
    const rowKey = keyOf(row);
    if (!rowKey) continue;
    const key = rowKey + (row.accountId ? `|${row.accountId}` : "");
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const suggestions: RecurringGroupSuggestion[] = [];
  for (const [groupKey, groupRows] of groups) {
    if (groupRows.length < 3) continue;
    const sorted = [...groupRows].sort((a, b) => a.date.getTime() - b.date.getTime());

    for (const frequency of frequencies) {
      const toleranceMs = shiftMs[frequency];
      let run = lastRun(sorted, onDueDate(frequency, toleranceMs));
      let start = run[0].date;
      if (anyDay && frequency === "monthly") {
        const monthly = lastRun(sorted, inNextMonth);
        if (monthly.length >= run.length) {
          run = monthly;
          start = usualStart(run);
        }
      }
      if (run.length >= 3) {
        const first = run[0];
        const last = run[run.length - 1];
        // The source goes on without it: a rule would bring back what has stopped.
        const next = occurrenceAt(start, frequency, run.length);
        if (next.getTime() + toleranceMs < until.getTime() || !accepts(run)) break;
        suggestions.push({
          key: `${groupKey}|${frequency}`,
          accountId: first.accountId,
          type: first.type,
          category: last.category,
          amountCents: usualAmount(run),
          note: sharedNote(run),
          frequency,
          rowNumbers: run.map((r) => r.rowNumber),
          startDate: dateKey(start),
          lastDate: dateKey(last.date)
        });
        break;
      }
    }
  }
  return suggestions;
}
