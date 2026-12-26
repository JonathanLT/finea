import type { CategoryBudget } from "@prisma/client";

/** From `startMonth` on, until the next one of the category. */
export type BudgetRow = Pick<
  CategoryBudget,
  "category" | "startMonth" | "amountCents" | "carryOver"
>;
type SetBudget = BudgetRow & { amountCents: number };

export const nextMonth = (month: Date) =>
  new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));

/** The budgets in force in a month, by category (037 FR-001). `rows` come oldest first. */
export function budgetsAt(rows: BudgetRow[], month: Date): Map<string, SetBudget> {
  const inForce = new Map<string, SetBudget>();
  for (const { amountCents, ...row } of rows) {
    if (row.startMonth > month) continue;
    if (amountCents === null) inForce.delete(row.category);
    else inForce.set(row.category, { ...row, amountCents });
  }
  return inForce;
}

/**
 * What the months before leave to `month` (037 FR-003): each one's budget and what it was left with,
 * minus what it spent. `rows` are those of one category, oldest first.
 */
export function carriedCents(
  rows: BudgetRow[],
  month: Date,
  spentIn: (month: string) => number
): number {
  const first = rows.find((row) => row.carryOver);
  let carried = 0;
  if (!first) return carried;
  for (let past = first.startMonth; past < month; past = nextMonth(past)) {
    const [budget] = budgetsAt(rows, past).values();
    const spent = spentIn(past.toISOString().slice(0, 7));
    carried = budget?.carryOver ? Math.max(0, budget.amountCents + carried - spent) : 0;
  }
  const [current] = budgetsAt(rows, month).values();
  return current?.carryOver ? carried : 0;
}
