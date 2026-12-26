import { describe, expect, it } from "vitest";
import { parseOfx } from "../../src/modules/imports/ofx-parser.js";

const read = (text: string) => {
  const { rows, problems } = parseOfx(text, "fr", "EUR")!;
  expect(problems).toEqual([]);
  return rows.map((row) =>
    [row.date.toISOString().slice(0, 10), row.type, row.amountCents, row.note].join(" ")
  );
};
const file = (operations: string) =>
  `<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR<BANKTRANLIST>${operations}</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe("parseOfx", () => {
  it("reads version 1, whose tags stay open", () => {
    const text = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>EUR
<BANKTRANLIST>
<DTSTART>20261201000000
<DTEND>20261231000000
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205
<TRNAMT>-45,90
<FITID>1
<NAME>PAIEMENT PAR CARTE
<MEMO>H&amp;M   PARIS 04/12
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261206120000[+1:CET]
<TRNAMT>+1850.00
<FITID>2
<NAME>VIR ACME
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1234.56<DTASOF>20261231</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`.replace(/\n/g, "\r\n");

    expect(read(text)).toEqual([
      "2026-12-05 expense 4590 PAIEMENT PAR CARTE H&M PARIS 04/12",
      "2026-12-06 income 185000 VIR ACME"
    ]);
  });

  it("reads version 2, on one line, without repeating the name that starts the memo", () => {
    expect(
      read(
        file(
          "<STMTTRN><DTPOSTED>20261205</DTPOSTED><TRNAMT>-00001500.0000</TRNAMT><NAME>PRLV AGENCE DU CENTR</NAME><MEMO>PRLV AGENCE DU CENTRE LOYER</MEMO></STMTTRN>"
        )
      )
    ).toEqual(["2026-12-05 expense 150000 PRLV AGENCE DU CENTRE LOYER"]);
  });

  it("names the operation that it cannot read, and keeps the others", () => {
    const { rows, problems } = parseOfx(
      file(
        "<STMTTRN><DTPOSTED>20261305<TRNAMT>-1.00</STMTTRN><STMTTRN><DTPOSTED>20261205<TRNAMT></STMTTRN><STMTTRN><DTPOSTED>20261205<TRNAMT>-1.00</STMTTRN>"
      ),
      "fr",
      "EUR"
    )!;
    expect(rows.map((row) => row.rowNumber)).toEqual([3]);
    expect(problems.map((problem) => problem.rowNumber)).toEqual([1, 2]);
  });

  it("refuses the account of another currency, and leaves other files alone", () => {
    expect(() => parseOfx(file(""), "fr", "CHF")).toThrow("Montant en EUR, alors");
    expect(parseOfx("Date;Montant\n05/12/2026;-45,90", "fr", "EUR")).toBeUndefined();
  });
});
