import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const date = new Date("2026-12-10");

/** One of everything a foyer can hold. */
async function fill(foyerId: string, userId: string) {
  const own = { foyerId, createdByUserId: userId };
  const money = { type: "expense", category: "loisirs", amountCents: 100 } as const;
  const account = await prisma.account.create({
    data: { foyerId, name: "Livret", kind: "savings", openingBalanceCents: 5000 }
  });
  await prisma.category.create({ data: { foyerId, type: "expense", name: "Chat" } });
  await prisma.categoryBudget.create({
    data: { foyerId, category: "loisirs", startMonth: new Date("2026-12-01"), amountCents: 100 }
  });
  const batch = await prisma.importBatch.create({
    data: {
      ...own,
      fileName: "a.csv",
      totalRows: 1,
      importedCount: 1,
      duplicateCount: 0,
      problemCount: 0
    }
  });
  const rule = await prisma.recurringRule.create({
    data: {
      ...own,
      ...money,
      frequency: "monthly",
      startDate: date,
      importBatchId: batch.id,
      accountId: account.id
    }
  });
  const transaction = await prisma.transaction.create({
    data: {
      ...money,
      foyerId,
      date,
      recordedByUserId: userId,
      recurringRuleId: rule.id,
      importBatchId: batch.id,
      accountId: account.id,
      receipt: {
        create: { fileName: "a.png", contentType: "image/png", data: new Uint8Array([1]) }
      }
    }
  });
  const goal = await prisma.savingsGoal.create({
    data: {
      ...own,
      name: "Vacances",
      entries: {
        create: {
          foyerId,
          type: "contribution",
          amountCents: 100,
          date,
          recordedByUserId: userId,
          sourceTransactionId: transaction.id
        }
      }
    }
  });
  await prisma.foyer.update({
    where: { id: foyerId },
    data: { openingBalanceCents: 9900, alertThresholdCents: 500, defaultSavingsGoalId: goal.id }
  });
  await prisma.sentNotification.create({
    data: { userId, key: `${foyerId}:negative:2026-12` }
  });
}

async function contents(foyerId: string) {
  const where = { foyerId };
  const foyer = await prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } });
  return {
    openingBalanceCents: foyer.openingBalanceCents,
    alertThresholdCents: foyer.alertThresholdCents,
    defaultGoal: foyer.defaultSavingsGoalId !== null,
    rows: await Promise.all([
      prisma.transaction.count({ where }),
      prisma.receipt.count({ where: { transaction: where } }),
      prisma.recurringRule.count({ where }),
      prisma.savingsGoal.count({ where }),
      prisma.goalEntry.count({ where }),
      prisma.categoryBudget.count({ where }),
      prisma.importBatch.count({ where }),
      prisma.category.count({ where }),
      prisma.account.count({ where }),
      prisma.sentNotification.count({ where: { key: { startsWith: foyerId } } })
    ])
  };
}
const FULL = {
  openingBalanceCents: 9900,
  alertThresholdCents: 500,
  defaultGoal: true,
  rows: Array(10).fill(1)
};
const EMPTY = {
  openingBalanceCents: 0,
  alertThresholdCents: 0,
  defaultGoal: false,
  rows: Array(10).fill(0)
};

describe("041-foyer-reset", () => {
  beforeEach(resetDb);

  async function setUp() {
    const admin = request.agent(app);
    const { id: adminId } = await signInWithGoogle(admin, "a@example.com");
    const { id: foyerId } = await createFoyerAs(admin, "Dupont");
    await admin.patch(`/api/foyers/${foyerId}`).send({ currency: "CHF" }).expect(200);
    const { token } = await inviteAndGetToken(admin, foyerId, "b@example.com");
    const member = request.agent(app);
    await signInWithGoogle(member, "b@example.com", token);
    await inviteAndGetToken(admin, foyerId, "c@example.com");
    await fill(foyerId, adminId);
    return { admin, adminId, member, foyerId };
  }

  it("empties the foyer, and keeps its settings, members, invitations and activity", async () => {
    const { admin, adminId, foyerId } = await setUp();
    const { id: otherId } = await createFoyerAs(admin, "Autre");
    await fill(otherId, adminId);
    const before = (await admin.get(`/api/foyers/${foyerId}/activity`)).body.entries;
    expect(await contents(foyerId)).toEqual(FULL);

    await admin.post(`/api/foyers/${foyerId}/reset`).expect(204);

    expect(await contents(foyerId)).toEqual(EMPTY);
    expect(await contents(otherId)).toEqual(FULL);
    const foyers = await admin.get("/api/foyers").expect(200);
    expect(foyers.body[0]).toMatchObject({
      id: foyerId,
      name: "Dupont",
      currency: "CHF",
      myRole: "admin"
    });
    expect((await admin.get(`/api/foyers/${foyerId}/members`)).body).toHaveLength(2);
    expect((await admin.get(`/api/foyers/${foyerId}/invitations`)).body).toHaveLength(1);
    const after = (await admin.get(`/api/foyers/${foyerId}/activity`)).body.entries;
    expect(after).toHaveLength(before.length + 1);
    expect(after).toContainEqual(
      expect.objectContaining({
        action: "updated",
        subject: "foyer",
        details: { reset: true }
      })
    );

    // An empty foyer works like a new one.
    const overview = await admin.get(`/api/foyers/${foyerId}/dashboard`).expect(200);
    expect(overview.body.currentBalanceCents).toBe(0);
    await admin.post(`/api/foyers/${foyerId}/reset`).expect(204);
  });

  it("is refused to the other members and outside the foyer", async () => {
    const { member, foyerId } = await setUp();
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "z@example.com");
    for (const agent of [member, outsider]) {
      await agent.post(`/api/foyers/${foyerId}/reset`).expect(403);
    }
    await request(app).post(`/api/foyers/${foyerId}/reset`).expect(401);
    expect(await contents(foyerId)).toEqual(FULL);
  });
});
