import { describe, expect, it } from "vitest";
import { parseImportCsv } from "../../src/modules/imports/csv-parser.js";

describe("parseImportCsv", () => {
  it("handles a quoted field containing a comma", () => {
    const csv = ['date,amountCents,type,category,note', '2026-11-05,4500,expense,alimentation,"Courses, pain"'].join(
      "\n"
    );
    const result = parseImportCsv(csv, "fr", "EUR");
    expect(result.problems).toEqual([]);
    expect(result.rows).toEqual([expect.objectContaining({ note: "Courses, pain" })]);
  });

  it("reports a row with an invalid date as a problem, identified by its position", () => {
    const csv = [
      "date,amountCents,type,category,note",
      "2026-11-05,4500,expense,alimentation,OK",
      "pas-une-date,1200,expense,transport,Mauvaise"
    ].join("\n");
    const result = parseImportCsv(csv, "fr", "EUR");
    expect(result.rows).toHaveLength(1);
    expect(result.problems).toEqual([{ rowNumber: 2, reason: expect.any(String) }]);
  });

  it("reports a category/type mismatch as a problem", () => {
    const csv = ["date,amountCents,type,category,note", "2026-11-05,4500,expense,salaire,Mauvaise catégorie"].join(
      "\n"
    );
    const result = parseImportCsv(csv, "fr", "EUR");
    expect(result.rows).toHaveLength(0);
    expect(result.problems).toEqual([{ rowNumber: 1, reason: expect.any(String) }]);
  });

  it("throws when the file cannot be parsed as CSV at all", () => {
    expect(() => parseImportCsv('a,b\n"unterminated', "fr", "EUR")).toThrow();
  });

  const one = (header: string, row: string) => parseImportCsv(`${header}\n${row}`, "fr", "EUR");

  it("reads a file saved by Excel in French: byte order mark, semicolons, decimal comma, empty lines", () => {
    const csv = "\ufeffDate;Type;Catégorie;Montant (EUR);Libellé\r\n31/12/2026;dépense;SANTE;1 234,5;Dentiste\r\n;;;;\r\n";
    expect(parseImportCsv(csv, "fr", "EUR")).toEqual({
      totalRows: 1,
      problems: [],
      rows: [
        {
          rowNumber: 1,
          type: "expense",
          category: "sante",
          amountCents: 123450,
          date: new Date("2026-12-31"),
          note: "Dentiste",
          goalName: undefined
        }
      ]
    });
  });

  it("reads a date day first, and never guesses", () => {
    const date = (text: string) => one("date,type,category,amount", `${text},expense,autre,1`);
    expect(date("05/12/2026").rows[0].date).toEqual(new Date("2026-12-05"));
    expect(date("5.1.2026").rows[0].date).toEqual(new Date("2026-01-05"));
    expect(date("05/12/26").rows[0].date).toEqual(new Date("2026-12-05"));
    expect(date("2026-12-05 18:30:00").rows[0].date).toEqual(new Date("2026-12-05"));
    for (const text of ["12/31/2026", "31/02/2026", "2026-02-31", "05-12-26", "2026-12", "demain"]) {
      expect(date(text).problems[0].reason).toBe(
        `La date «\u00a0${text}\u00a0» est illisible. Écrivez-la comme ceci\u00a0: 31/12/2026.`
      );
    }
    expect(date("05/12/0026").problems).toHaveLength(1);
  });

  it("reads an amount to the cent, and refuses what could mean two different amounts", () => {
    const amount = (text: string) => one("date,type,category,amount", `2026-12-01,expense,autre,"${text}"`);
    for (const [text, cents] of [
      ["12", 1200],
      ["12.3", 1230],
      ["0,07", 7],
      ["1\u202f234,56", 123456],
      ["1'234.56", 123456],
      ["1.234,56", 123456],
      ["1,234,567.8", 123456780],
      ["1 234,56 €", 123456],
      ["EUR 12", 1200]
    ] as const) {
      expect(amount(text).rows[0].amountCents).toBe(cents);
    }
    const francs = parseImportCsv(
      "date,type,category,amount\n2026-12-01,expense,autre,1 500 F CFA",
      "fr",
      "XOF"
    );
    expect(francs.rows[0].amountCents).toBe(150000);
    for (const text of ["1,234", "1.234", "1.23,45", "12 $", "0", "-5", "abc", ""]) {
      expect(amount(text).problems).toHaveLength(1);
    }
    expect(one("date,type,category,amountCents", "2026-12-01,expense,autre,12.5").problems).toHaveLength(1);
    expect(() => one("date,type,category,montant (USD)", "2026-12-01,expense,autre,12")).toThrow(
      "Montant en USD, alors que votre foyer compte en EUR."
    );
  });

  it("says which columns are missing, and which line breaks the file", () => {
    expect(() => one("libellé;type", "Pain;dépense")).toThrow(
      "Il manque des colonnes dans ce fichier\u00a0: Date, Montant."
    );
    expect(() => one("date;montant", "2026-12-01;12")).toThrow(
      "Il manque des colonnes dans ce fichier\u00a0: Type, Catégorie."
    );
    expect(() => one("date,type,category,amount", "2026-12-01,expense,autre,1,2")).toThrow("la ligne 2 ");
  });
});
