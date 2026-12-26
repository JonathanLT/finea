import { describe, expect, it } from "vitest";
import { readText } from "../../src/lib/readText.js";
import { t } from "../../src/lib/i18n.js";
import de from "../../src/locales/de.js";
import en from "../../src/locales/en.js";
import es from "../../src/locales/es.js";
import it_ from "../../src/locales/it.js";
import pt from "../../src/locales/pt.js";

describe.each(Object.entries({ en, de, es, it: it_, pt }))("dictionary %s", (_, messages) => {
  // The compiler checks the keys, not what is inside the texts.
  it("keeps the parameters and the plural forms of the French texts", () => {
    const shape = (text: string) => [
      [...new Set(text.match(/\{\w+\}/g))].sort(),
      text.split("|").length
    ];
    for (const [french, translation] of Object.entries(messages)) {
      expect(shape(translation), french).toEqual(shape(french));
    }
  });
});

describe("t, in French", () => {
  it("fills in the parameters, picks the plural and sets the spaces", () => {
    expect(t("{count} transaction|{count} transactions", { count: 0 })).toBe("0 transaction");
    expect(t("{count} transaction|{count} transactions", { count: 1234 })).toBe(
      `${(1234).toLocaleString("fr-FR")} transactions`
    );
    expect(t("Supprimer « {name} » ?", { name: "A : B" })).toBe(
      "Supprimer «\u00a0A : B\u00a0»\u00a0?"
    );
  });
});

describe("readText", () => {
  it("reads UTF-8, and Windows-1252 as saved by Excel", async () => {
    expect(await readText(new Blob(["Épargne"]))).toBe("Épargne");
    expect(await readText(new Blob([new Uint8Array([0xc9, 0x70, 0x61])]))).toBe("Épa");
  });
});
