import { describe, expect, it } from "vitest";
import de from "../../src/locales/de.js";
import en from "../../src/locales/en.js";
import es from "../../src/locales/es.js";
import it_ from "../../src/locales/it.js";
import pt from "../../src/locales/pt.js";
import { formatAmount, formatDay, translate } from "../../src/lib/i18n.js";

describe("translate", () => {
  it("picks the plural form, and writes numbers as the language does", () => {
    const key =
      "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention";
    expect(translate("fr", key, { foyer: "A|B", count: 1 })).toBe(
      "A|B\u00a0: un point mérite votre attention"
    );
    expect(translate("de", key, { foyer: "Dupont", count: 1200 })).toBe(
      "Dupont: 1.200 Punkte brauchen Ihre Aufmerksamkeit"
    );
  });

  it("writes an amount in the currency of the foyer and the language of the member", () => {
    expect(formatAmount("de", "CHF", -123456)).toBe("-1.234,56\u00a0CHF");
    expect(formatAmount("en", "EUR", 5)).toBe("€0.05");
  });

  it("says the first of the month as each language does", () => {
    const first = new Date("2027-01-01");
    expect(formatDay("fr", first)).toBe("1er janvier");
    expect(formatDay("it", first)).toBe("1º gennaio");
    expect(formatDay("de", first)).toBe("1. Januar");
    expect(formatDay("fr", first, { month: "long", year: "numeric" })).toBe("janvier 2027");
  });

  it.each(Object.entries({ en, de, es, it: it_, pt }))(
    "keeps every value and both plural forms in %s",
    (_language, messages) => {
      const shape = (text: string) => [
        text.split("|").length,
        [...new Set(text.match(/\{\w+\}/g))].sort()
      ];
      for (const [key, text] of Object.entries(messages)) {
        expect([key, shape(text)]).toEqual([key, shape(key)]);
      }
    }
  );
});
