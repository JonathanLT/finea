import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { detectDuplicates } from "../../src/modules/imports/duplicate-detection.js";
import type { ParsedRow } from "../../src/modules/imports/csv-parser.js";
import { resetDb } from "../helpers.js";

function row(rowNumber: number, overrides: Partial<ParsedRow> = {}): ParsedRow {
  return {
    rowNumber,
    type: "expense",
    category: "transport",
    amountCents: 1200,
    date: new Date("2026-11-05"),
    note: "Métro",
    ...overrides
  };
}

describe("detectDuplicates (FR-013)", () => {
  beforeEach(resetDb);

  it("flags a row matching an existing transaction on (type, amountCents, date, note), ignoring category", async () => {
    const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
    const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
    await prisma.transaction.create({
      data: {
        foyerId: foyer.id,
        recordedByUserId: user.id,
        type: "expense",
        category: "loisirs",
        amountCents: 1200,
        date: new Date("2026-11-05"),
        note: "Métro"
      }
    });

    const duplicates = await detectDuplicates(foyer.id, [row(1)], "fr");
    expect(duplicates).toEqual([{ rowNumber: 1, reason: expect.any(String) }]);
  });

  it("does not flag a row whose note differs from the existing transaction's", async () => {
    const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
    const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
    await prisma.transaction.create({
      data: {
        foyerId: foyer.id,
        recordedByUserId: user.id,
        type: "expense",
        category: "transport",
        amountCents: 1200,
        date: new Date("2026-11-05"),
        note: "Bus"
      }
    });

    const duplicates = await detectDuplicates(foyer.id, [row(1, { note: "Métro" })], "fr");
    expect(duplicates).toEqual([]);
  });

  it("flags only the second of two identical rows within the same file", async () => {
    const foyer = await prisma.foyer.create({ data: { name: "Dupont" } });
    const duplicates = await detectDuplicates(foyer.id, [row(1), row(2)], "fr");
    expect(duplicates).toEqual([{ rowNumber: 2, reason: expect.any(String) }]);
  });
});
