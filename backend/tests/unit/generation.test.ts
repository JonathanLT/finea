import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { generateDueTransactions } from "../../src/modules/recurring-rules/generation.service.js";
import { resetDb } from "../helpers.js";

async function createRule() {
  const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
  const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
  return prisma.recurringRule.create({
    data: {
      foyerId: foyer.id,
      createdByUserId: user.id,
      type: "expense",
      category: "logement",
      amountCents: 85000,
      frequency: "monthly",
      startDate: new Date("2026-09-23")
    }
  });
}

describe("generateDueTransactions (FR-004)", () => {
  beforeEach(resetDb);

  it("generates no duplicates when run twice for the same rule and today", async () => {
    const rule = await createRule();
    const today = new Date("2026-12-23");

    await generateDueTransactions(rule, today);
    const afterFirst = await prisma.transaction.findMany({ where: { recurringRuleId: rule.id } });
    expect(afterFirst).toHaveLength(4);

    const refreshed = await prisma.recurringRule.findUniqueOrThrow({ where: { id: rule.id } });
    await generateDueTransactions(refreshed, today);
    const afterSecond = await prisma.transaction.findMany({ where: { recurringRuleId: rule.id } });
    expect(afterSecond).toHaveLength(4);
  });

  it("inserts nothing when there is no due occurrence since the last pass", async () => {
    const rule = await createRule();
    await generateDueTransactions(rule, new Date("2026-09-23"));
    const refreshed = await prisma.recurringRule.findUniqueOrThrow({ where: { id: rule.id } });

    await generateDueTransactions(refreshed, new Date("2026-09-23"));
    const transactions = await prisma.transaction.findMany({ where: { recurringRuleId: rule.id } });
    expect(transactions).toHaveLength(1);
  });
});
