import { HttpError } from "../../lib/httpError.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { logActivity } from "../activity/activity.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { expensesByCategory, resolveMonth } from "../dashboard/dashboard.service.js";
import { addCents, monthCategoryKey, type MonthlyCents } from "../dashboard/everyday-spending.js";
import { budgetsAt, carriedCents, type BudgetRow } from "./budget-history.js";

const currentMonthStart = () => resolveMonth(undefined, today()).monthStart;

/** What each category spent in a month, next to its budget then (null when none was set). */
export async function listBudgets(foyerId: string, month?: string) {
  const { monthStart, monthEnd } = resolveMonth(month, today());
  const [categories, rows, spent] = await Promise.all([
    foyerCategories(foyerId),
    prisma.categoryBudget.findMany({ where: { foyerId }, orderBy: { startMonth: "asc" } }),
    expensesByCategory(foyerId, monthStart, monthEnd)
  ]);
  const inForce = budgetsAt(rows, monthStart);
  // The current month is not over: what it will leave to those to come is not known (037).
  const carried =
    monthStart > currentMonthStart()
      ? new Map<string, number>()
      : await carriedInto(foyerId, monthStart, rows);
  return categories.budgeted.map((category) => ({
    category,
    budgetCents: inForce.get(category)?.amountCents ?? null,
    /** Left by the months before, on top of budgetCents. */
    carriedCents: carried.get(category) ?? 0,
    carryOver: inForce.get(category)?.carryOver ?? false,
    spentCents: spent.find((s) => s.category === category)?.amountCents ?? 0
  }));
}

/** What the months before leave to `month`, for the categories that carry it over. */
async function carriedInto(foyerId: string, month: Date, rows: BudgetRow[]) {
  const first = rows.find((row) => row.carryOver);
  const carried = new Map<string, number>();
  if (!first || first.startMonth >= month) return carried;

  const categories = [...budgetsAt(rows, month).values()]
    .filter(({ carryOver }) => carryOver)
    .map(({ category }) => category);
  const days = await prisma.transaction.groupBy({
    by: ["category", "date"],
    where: {
      foyerId,
      type: "expense",
      category: { in: categories },
      date: { gte: first.startMonth, lt: month }
    },
    _sum: { amountCents: true }
  });
  const spent: MonthlyCents = new Map();
  for (const { category, date, _sum } of days) {
    addCents(spent, date, category, _sum.amountCents ?? 0);
  }
  for (const category of categories) {
    const own = rows.filter((row) => row.category === category);
    const spentIn = (key: string) => spent.get(monthCategoryKey(key, category)) ?? 0;
    carried.set(category, carriedCents(own, month, spentIn));
  }
  return carried;
}

/** From the current month on: past ones keep theirs (037 FR-001). */
export async function setBudget(
  foyerId: string,
  actorUserId: string,
  category: string,
  budget: { amountCents: number; carryOver: boolean }
) {
  if (!(await foyerCategories(foyerId)).budgeted.includes(category)) {
    throw new HttpError(400, "Cette catégorie ne peut pas avoir de budget.");
  }
  const key = { foyerId, category, startMonth: currentMonthStart() };
  await prisma.$transaction(async (tx) => {
    await tx.categoryBudget.upsert({
      where: { foyerId_category_startMonth: key },
      create: { ...key, ...budget },
      update: budget
    });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "budget",
      details: { category, ...budget }
    });
  });
}

/** From the current month on, too. Removing a budget that is already gone is not an error. */
export async function removeBudget(foyerId: string, actorUserId: string, category: string) {
  const key = { foyerId, category, startMonth: currentMonthStart() };
  const removed = { amountCents: null, carryOver: false };
  await prisma.$transaction(async (tx) => {
    const rows = await tx.categoryBudget.findMany({
      where: { foyerId, category },
      orderBy: { startMonth: "asc" }
    });
    if (!budgetsAt(rows, key.startMonth).has(category)) return;
    await tx.categoryBudget.upsert({
      where: { foyerId_category_startMonth: key },
      create: { ...key, ...removed },
      update: removed
    });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "budget",
      details: { category }
    });
  });
}
