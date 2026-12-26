import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { computeMonthlyOverview } from "../../src/modules/dashboard/dashboard.service.js";
import { generateDueTransactions } from "../../src/modules/recurring-rules/generation.service.js";
import { FinancialCalculationError } from "../../src/lib/financialCalculationError.js";
import { resetDb } from "../helpers.js";

async function createFoyer() {
  const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
  const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
  return { user, foyer };
}

async function createRule(foyerId: string, userId: string) {
  return prisma.recurringRule.create({
    data: {
      foyerId,
      createdByUserId: userId,
      type: "expense",
      category: "logement",
      amountCents: 85000,
      frequency: "monthly",
      startDate: new Date("2026-09-23")
    }
  });
}

describe("financial-calculation assertions (Constitution I / FR-001)", () => {
  beforeEach(resetDb);

  it("computeMonthlyOverview: a known-good input does not throw and keeps its usual output", async () => {
    const { foyer } = await createFoyer();
    const overview = await computeMonthlyOverview(foyer.id);
    expect(overview.currentBalanceCents).toBe(0);
    expect(overview.recordedIncomeCents).toBe(0);
    expect(overview.recordedExpenseCents).toBe(0);
    expect(overview.endOfMonthBalanceCents).toBe(0);
  });

  it("computeMonthlyOverview: a non-finite computed amount throws FinancialCalculationError", async () => {
    const { foyer } = await createFoyer();
    const groupBySpy = vi.spyOn(prisma.transaction, "groupBy").mockResolvedValueOnce([
      // @ts-expect-error - forcing an incoherent result to exercise the defensive assertion
      { type: "income", accountId: null, toAccountId: null, _sum: { amountCents: NaN } }
    ]);

    await expect(computeMonthlyOverview(foyer.id)).rejects.toThrow(FinancialCalculationError);

    groupBySpy.mockRestore();
  });

  it("generateDueTransactions: a known-good rule does not throw and generates as usual", async () => {
    const { user, foyer } = await createFoyer();
    const rule = await createRule(foyer.id, user.id);

    await expect(generateDueTransactions(rule, new Date("2026-12-23"))).resolves.not.toThrow();
    const transactions = await prisma.transaction.findMany({ where: { recurringRuleId: rule.id } });
    expect(transactions.length).toBeGreaterThan(0);
  });

  it("generateDueTransactions: a non-finite rule amount throws FinancialCalculationError", async () => {
    const { user, foyer } = await createFoyer();
    const rule = await createRule(foyer.id, user.id);
    const corrupted = { ...rule, amountCents: NaN };

    await expect(generateDueTransactions(corrupted, new Date("2026-12-23"))).rejects.toThrow(
      FinancialCalculationError
    );
    const transactions = await prisma.transaction.findMany({ where: { recurringRuleId: rule.id } });
    expect(transactions).toHaveLength(0);
  });
});
