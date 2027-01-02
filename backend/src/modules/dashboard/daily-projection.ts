import { FinancialCalculationError } from "../../lib/financialCalculationError.js";
import { prisma } from "../../lib/prisma.js";
import { today as currentDay } from "../../lib/today.js";
import { foyerAccounts } from "../accounts/accounts.service.js";
import { computeMonthlyOverviews, resolveMonth } from "./dashboard.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** At the end of a month, the rent of the next one matters more (047 FR-001). */
const DAYS_AHEAD = 7;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export interface DayMovement {
  date: string;
  category: string;
  note: string | null;
  /** What it does to the foyer's balance. */
  effectCents: number;
}

/** Everyday spending expected between two days, both included. */
interface Estimate {
  from: string;
  to: string;
  cents: number;
}

export interface ProjectedDay {
  date: string;
  /** Once the day is over. */
  balanceCents: number;
  /** The same if nobody spent anything but what is planned. */
  certainCents: number;
  /** This day's share of the everyday spending, already taken off the balance. */
  estimatedCents: number;
  movements: DayMovement[];
}

export interface LowPoint {
  date: string;
  amountCents: number;
  /** False when it is today's balance: nothing lower is expected. */
  projected: boolean;
}

/** The expected balance at the end of each day from `from` to `to` (047 FR-001 to FR-003). */
export function projectDays({
  from,
  to,
  balanceCents,
  movements,
  estimates
}: {
  from: string;
  to: string;
  /** Today's. */
  balanceCents: number;
  movements: DayMovement[];
  estimates: Estimate[];
}): ProjectedDay[] {
  const days: ProjectedDay[] = [];
  let certainCents = balanceCents;
  let spentCents = 0;
  for (let time = Date.parse(from); time <= Date.parse(to); time += DAY_MS) {
    const date = isoDay(time);
    const ofDay = movements.filter((movement) => movement.date === date);
    let estimatedCents = 0;
    for (const { from, to, cents } of estimates) {
      if (date < from || date > to) continue;
      const count = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
      const rank = (time - Date.parse(from)) / DAY_MS;
      // Rounded on what is gone so far: the shares add up to the estimate, to the cent.
      estimatedCents +=
        Math.round((cents * (rank + 1)) / count) - Math.round((cents * rank) / count);
    }
    for (const { effectCents } of ofDay) certainCents += effectCents;
    spentCents += estimatedCents;
    days.push({
      date,
      balanceCents: certainCents - spentCents,
      certainCents,
      estimatedCents,
      movements: ofDay
    });
  }
  return days;
}

/** The lowest of today's balance and those to come, on the first day it is reached (FR-005). */
export function lowestPoint(balanceCents: number, days: ProjectedDay[]): LowPoint {
  let lowest: LowPoint = { date: days[0].date, amountCents: balanceCents, projected: false };
  for (const day of days) {
    if (day.balanceCents < lowest.amountCents) {
      lowest = { date: day.date, amountCents: day.balanceCents, projected: true };
    }
  }
  return lowest;
}

async function project(foyerId: string) {
  const today = currentDay();
  const { month, monthEnd } = resolveMonth(undefined, today);
  const horizon = new Date(Math.max(monthEnd.getTime(), today.getTime() + DAYS_AHEAD * DAY_MS));
  const lastMonth = isoDay(horizon.getTime()).slice(0, 7);
  const ahead = { foyerId, date: { gt: today, lte: horizon } };
  const [overviews, accounts, transactions, goalEntries] = await Promise.all([
    computeMonthlyOverviews(foyerId, lastMonth, lastMonth === month ? 1 : 2),
    foyerAccounts(foyerId),
    // What the overviews may record is due today at the latest: never among these.
    prisma.transaction.findMany({ where: ahead, orderBy: { createdAt: "asc" } }),
    // The others left the balance with their transaction (accounts.service.ts).
    prisma.goalEntry.findMany({
      where: { ...ahead, sourceTransactionId: null },
      include: { goal: { select: { name: true } } }
    })
  ]);
  const [overview] = overviews;
  const movements: DayMovement[] = [
    ...transactions.map((tx) => ({
      date: isoDay(tx.date.getTime()),
      category: tx.category,
      note: tx.note,
      effectCents: accounts.effectCents(tx)
    })),
    ...goalEntries.map(({ date, type, amountCents, goal }) => ({
      date: isoDay(date.getTime()),
      category: "epargne",
      note: goal.name,
      effectCents: type === "contribution" ? -amountCents : amountCents
    })),
    ...overviews
      .flatMap(({ upcomingOccurrences }) => upcomingOccurrences)
      .map(({ date, category, note, effectCents }) => ({ date, category, note, effectCents }))
  ].filter(({ effectCents }) => effectCents !== 0);

  // Each overview estimates from today to the end of its month: the second one holds the first.
  let before = 0;
  const estimates = overviews.map(({ month, everydaySpending }) => {
    const total = everydaySpending.reduce((sum, { estimatedCents }) => sum + estimatedCents, 0);
    const { monthStart, monthEnd } = resolveMonth(month, today);
    const estimate = {
      from: isoDay(Math.max(monthStart.getTime(), today.getTime())),
      to: isoDay(monthEnd.getTime()),
      cents: total - before
    };
    before = total;
    return estimate;
  });

  const days = projectDays({
    from: isoDay(today.getTime()),
    to: isoDay(horizon.getTime()),
    balanceCents: overview.currentBalanceCents,
    movements,
    estimates
  });
  const lastOfMonth = days.find(({ date }) => date === isoDay(monthEnd.getTime()))!;
  return { overview, days, lastOfMonth, lowPoint: lowestPoint(overview.currentBalanceCents, days) };
}

/** Today's overview, and how the balance gets to its end of month, day by day (047). */
export async function computeDailyProjection(foyerId: string) {
  const agrees = ({ lastOfMonth, overview }: Awaited<ReturnType<typeof project>>) =>
    lastOfMonth.balanceCents === overview.endOfMonthBalanceCents;
  let projection = await project(foyerId);
  // Someone may have recorded something between two of its queries.
  if (!agrees(projection)) projection = await project(foyerId);
  if (!agrees(projection)) {
    throw new FinancialCalculationError(
      "dashboard.computeDailyProjection",
      `the last day does not end with the end-of-month balance for foyer ${foyerId}`
    );
  }
  return projection;
}
