import { language, locale } from "./i18n.js";

const monthFormatter = new Intl.DateTimeFormat(locale, {
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});
const shortMonthFormatter = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
const dateFormatter = new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

const shortDateFormatter = new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
});

const dayMonthFormatter = new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  timeZone: "UTC"
});

/** Intl writes "1 décembre" where French and Italian say "the first". */
function ordinal(date: string): string {
  const first = { fr: "1er", it: "1º" }[language as string];
  return first ? date.replace(/^1(?!\d)/, first) : date;
}

export function currentMonth(): string {
  return isoDay().slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function formatMonthLabel(month: string): string {
  return monthFormatter.format(new Date(month));
}

/** `date` is a "YYYY-MM" month or a "YYYY-MM-DD" day. */
export function shortMonth(date: string): string {
  return shortMonthFormatter.format(new Date(date));
}

export function formatDate(date: string): string {
  return ordinal(dateFormatter.format(new Date(date)));
}

/** For dense lists, where the full month would wrap on a phone. */
export function formatShortDate(date: string): string {
  return ordinal(shortDateFormatter.format(new Date(date)));
}

/** Under a heading that already gives the year. */
export function formatDayMonth(date: string): string {
  return ordinal(dayMonthFormatter.format(new Date(date)));
}

/** "1–25 nov." */
export function formatDayRange(from: string, to: string): string {
  return ordinal(dayMonthFormatter.formatRange(new Date(from), new Date(to)));
}

/** The moment something happened, in the user's own time zone. */
export function formatDateTime(instant: string): string {
  return ordinal(
    new Date(instant).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })
  );
}

/** First and last calendar day of a "YYYY-MM" month, as "YYYY-MM-DD" strings. */
export function monthBounds(month: string): { start: string; end: string } {
  const [year, mon] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, mon, 0)).toISOString().slice(0, 10);
  return { start: `${month}-01`, end };
}

/**
 * What to compare a month with: the same days of the one before while it is running, as three days
 * against a whole month would always look like good news; then that whole month.
 */
export function monthBefore(month: string): { start: string; end: string } {
  const { start, end } = monthBounds(shiftMonth(month, -1));
  const sameDay = start.slice(0, 8) + isoDay().slice(8);
  return { start, end: month === currentMonth() && sameDay < end ? sameDay : end };
}

/** Today's date where the user is, or a day before or after it. */
export function isoDay(daysFromToday = 0): string {
  const now = new Date();
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  return new Date(day).toISOString().slice(0, 10);
}
