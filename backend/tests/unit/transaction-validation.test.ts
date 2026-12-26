import { categoriesOf } from "../../src/modules/categories/categories.service.js";
import { describe, expect, it } from "vitest";
import { HttpError } from "../../src/lib/httpError.js";
import { transactionFieldsSchema } from "../../src/modules/transactions/transactions.validation.js";

describe("transactionFieldsSchema", () => {
  it("rejects a zero or negative amount", () => {
    const base = { type: "expense" as const, category: "autre" as const, date: "2026-12-01" };
    expect(() => transactionFieldsSchema.parse({ ...base, amountCents: 0 })).toThrow();
    expect(() => transactionFieldsSchema.parse({ ...base, amountCents: -1 })).toThrow();
    expect(() => transactionFieldsSchema.parse({ ...base, amountCents: 1 })).not.toThrow();
  });
});

describe("assertCategoryMatchesType", () => {
  it("accepts a category that belongs to the given type", () => {
    expect(() => categoriesOf([]).assertMatches("expense", "transport")).not.toThrow();
    expect(() => categoriesOf([]).assertMatches("expense", "epargne")).not.toThrow();
    expect(() => categoriesOf([]).assertMatches("income", "salaire")).not.toThrow();
  });

  it("rejects a category that does not belong to the given type", () => {
    expect(() => categoriesOf([]).assertMatches("income", "transport")).toThrow(HttpError);
    expect(() => categoriesOf([]).assertMatches("income", "epargne")).toThrow(HttpError);
    expect(() => categoriesOf([]).assertMatches("expense", "salaire")).toThrow(HttpError);
  });
});
