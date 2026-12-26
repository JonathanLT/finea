import type { RecurringFrequency } from "@prisma/client";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The nth occurrence, startDate being the 0th. Always counted from startDate, which anchors
 * the day of every occurrence: a rule of the 31st falls on Feb 28, then on Mar 31 again (FR-012).
 */
export function occurrenceAt(startDate: Date, frequency: RecurringFrequency, n: number): Date {
  const year = startDate.getUTCFullYear();
  const month = startDate.getUTCMonth();
  const day = startDate.getUTCDate();
  if (frequency === "weekly") return new Date(Date.UTC(year, month, day + 7 * n));

  const targetMonth = month + n * (frequency === "monthly" ? 1 : 12);
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay)));
}

/**
 * Which occurrence `date` stands for. Whole months, not days, for monthly and yearly rules: a
 * cursor off the rule's own day (stored before occurrences were anchored, or left by another
 * frequency) must not make the same month count twice.
 */
function occurrenceIndex(startDate: Date, frequency: RecurringFrequency, date: Date): number {
  if (frequency === "weekly") return Math.floor((date.getTime() - startDate.getTime()) / WEEK_MS);
  const months =
    (date.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
    date.getUTCMonth() -
    startDate.getUTCMonth();
  return Math.floor(months / (frequency === "monthly" ? 1 : 12));
}

/** The occurrence that follows `after`, or startDate itself when nothing was generated yet. */
export function nextOccurrence(
  startDate: Date,
  frequency: RecurringFrequency,
  after: Date | null
): Date {
  return occurrenceAt(
    startDate,
    frequency,
    after ? occurrenceIndex(startDate, frequency, after) + 1 : 0
  );
}

/**
 * Collects every occurrence date from (startDate, strictly after `after` if
 * given, else starting at startDate itself) up to and including `today`,
 * stopping at `endDate` when set. Never returns a date after `today` (FR-005).
 */
export function collectDueOccurrences(
  startDate: Date,
  frequency: RecurringFrequency,
  today: Date,
  after: Date | null,
  endDate: Date | null
): Date[] {
  const due: Date[] = [];
  let candidate = nextOccurrence(startDate, frequency, after);

  while (candidate <= today && (!endDate || candidate <= endDate)) {
    due.push(candidate);
    candidate = nextOccurrence(startDate, frequency, candidate);
  }

  return due;
}
