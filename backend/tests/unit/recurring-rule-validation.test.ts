import { describe, expect, it } from "vitest";
import { recurringRuleFieldsSchema } from "../../src/modules/recurring-rules/recurring-rules.validation.js";

describe("recurringRuleFieldsSchema", () => {
  const base = { type: "expense" as const, category: "autre" as const, frequency: "monthly" as const, startDate: "2026-09-01" };

  it("rejects a zero or negative amount", () => {
    expect(() => recurringRuleFieldsSchema.parse({ ...base, amountCents: 0 })).toThrow();
    expect(() => recurringRuleFieldsSchema.parse({ ...base, amountCents: -1 })).toThrow();
    expect(() => recurringRuleFieldsSchema.parse({ ...base, amountCents: 1 })).not.toThrow();
  });

  // Category/type matching is enforced by assertCategoryMatchesType, reused as-is
  // from transactions.validation.ts and already covered by its own test suite.

  it("rejects an endDate before startDate", () => {
    expect(() =>
      recurringRuleFieldsSchema.parse({ ...base, amountCents: 1000, endDate: "2026-08-01" })
    ).toThrow();
    expect(() =>
      recurringRuleFieldsSchema.parse({ ...base, amountCents: 1000, endDate: "2026-10-01" })
    ).not.toThrow();
  });
});
