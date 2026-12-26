import { describe, expect, it } from "vitest";
import { parseStatement } from "../../src/modules/imports/statement-parser.js";

const read = (csv: string) => {
  const { rows, problems } = parseStatement(csv, "fr", "EUR")!;
  expect(problems).toEqual([]);
  return rows.map((row) =>
    [row.date.toISOString().slice(0, 10), row.type, row.amountCents, row.note].join(" ")
  );
};

describe("parseStatement", () => {
  // Headers of real exports, with made-up rows: 45.90 spent, then 1,850 received.
  it.each([
    [
      "Crédit Agricole",
      'Téléchargement du 31/12/2026;\n\nSolde au 31/12/2026 1 234,56 €\n\nDate;Libellé;Débit euros;Crédit euros;\n05/12/2026;"CB  CARREFOUR\n04/12 ";45,90;;\n06/12/2026;"VIR ACME";;1 850,00;'
    ],
    [
      "BNP Paribas",
      "Compte de chèques;****1234;31/12/2026;;1 234,56\nDate operation;Libelle court;Type operation;Libelle operation;Montant operation en euro\n05-12-2026;PAIEMENT CB;CARTE;CB CARREFOUR 04/12;-45,90\n06-12-2026;VIREMENT;VIR;VIR ACME;1 850,00"
    ],
    [
      "Société Générale",
      "Date;Nature de l'opération;Débit;Crédit;Devise;Date de valeur;Libellé interbancaire\n05/12/2026;CB CARREFOUR 04/12;-45,90;;EUR;06/12/2026;CARTE\n06/12/2026;VIR ACME;;1850,00;EUR;07/12/2026;VIREMENT"
    ],
    [
      "Caisse d'Épargne",
      "Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation\n5/12/2026;Carrefour;CB CARREFOUR 04/12;;;;;;-45.9;;4/12/2026;5/12/2026;0\n6/12/2026;;VIR ACME;;;;;;;+1850;6/12/2026;6/12/2026;0"
    ],
    [
      "BoursoBank",
      'dateOp;dateVal;label;category;categoryParent;supplierFound;amount;accountNum;accountLabel;accountBalance\n05/12/26;06/12/26;"CB CARREFOUR 04/12";"Courses";"Quotidien";"carrefour";-45,90;X;"BOURSO";42\n06/12/26;06/12/26;"VIR ACME";"Virements";"Revenus";"";1850,00;X;"BOURSO";42'
    ],
    [
      "Revolut",
      "Type,Produit,Date de début,Date de fin,Description,Montant,Frais,Devise,État,Solde\nPaiement,Actuel,2026-12-05 18:30:00,2026-12-06 02:00:00,CB CARREFOUR 04/12,-45.90,0.00,EUR,TERMINÉ,1\nAjout,Actuel,2026-12-06 08:00:00,2026-12-06 08:00:00,VIR ACME,1850.00,0.00,EUR,TERMINÉ,1"
    ],
    [
      "N26",
      '"Date","Bénéficiaire","Numéro de compte","Type de transaction","Référence de paiement","Montant (EUR)","Montant (Devise étrangère)"\n"2026-12-05","CB CARREFOUR 04/12","","MasterCard","","-45.9","-48.0"\n"2026-12-06","VIR ACME","","Revenu","","1850.0",""'
    ],
    [
      "DKB",
      '"Girokonto";"DE33"\n""\n"Kontostand vom 31.12.2026:";"1234,56 EUR"\n""\n"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)"\n"05.12.26";"06.12.26";"Gebucht";"ISSUER";"CB CARREFOUR 04/12";"VISA Debit";"Ausgang";"DE33";"-45,90 €"\n"06.12.26";"06.12.26";"Gebucht";"ACME";"VIR ACME";"";"Eingang";"DE33";"1.850,00 €"'
    ],
    [
      "Commerzbank",
      "Buchungstag;Wertstellung;Umsatzart;Buchungstext;Betrag;Währung;Auftraggeberkonto\n05.12.2026;06.12.2026;Lastschrift;CB CARREFOUR 04/12;-45,90;EUR;538917600\n06.12.2026;06.12.2026;Gutschrift;VIR ACME;1.850,00;EUR;538917600"
    ],
    [
      "Fineco",
      "Data_Operazione;Data_Valuta;Entrate;Uscite;Descrizione;Stato\n05/12/2026;06/12/2026;;-45,90;CB CARREFOUR 04/12;Contabilizzato\n06/12/2026;06/12/2026;1.850,00;;VIR ACME;Contabilizzato"
    ],
    [
      "CaixaBank",
      "Fecha;Fecha valor;Movimiento;Más datos;Importe;Saldo\n05/12/2026;06/12/2026;CB CARREFOUR 04/12;;-45,90;1.234,56\n06/12/2026;06/12/2026;VIR ACME;;1.850,00;3.084,56"
    ],
    [
      "ActivoBank",
      "Data Lanc.\tData Valor\tDescrição\tValor\tSaldo\n05/12/2026\t06/12/2026\tCB CARREFOUR 04/12\t-45,90\t1.234,56\n06/12/2026\t06/12/2026\tVIR ACME\t1.850,00\t3.084,56"
    ],
    [
      "Lloyds",
      'Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance\n05/12/2026,DEB,1,2,CB CARREFOUR 04/12,45.90,,1\n06/12/2026,FPI,1,2,VIR ACME,,"1,850.00",1'
    ]
  ])("reads the file of %s as it is", (_bank, csv) => {
    expect(read(csv)).toEqual([
      "2026-12-05 expense 4590 CB CARREFOUR 04/12",
      "2026-12-06 income 185000 VIR ACME"
    ]);
  });

  it("uses the Type and the category of the file when it understands them", () => {
    const csv =
      "Date;Libellé;Montant;Type\n05/12/2026;Pain;3,20;Dépense\n06/12/2026;Paie;1850;Revenu";
    expect(read(csv)).toEqual(["2026-12-05 expense 320 Pain", "2026-12-06 income 185000 Paie"]);

    const categories =
      "Date;Libellé;Montant;Catégorie\n05/12/2026;Pain;-3;alimentation\n05/12/2026;Vélo;-9;Sport";
    expect(parseStatement(categories, "fr", "EUR")!.rows.map((row) => row.category)).toEqual([
      "alimentation",
      "autre"
    ]);
  });

  it("refuses to guess which amounts are expenses", () => {
    expect(() => read("Date;Libellé;Montant\n05/12/2026;Pain;3,20")).toThrow(
      "tous ses montants sont positifs"
    );
  });

  it("never counts an amount in another currency", () => {
    expect(() => read("Date;Libellé;Montant (USD)\n05/12/2026;Pain;-3,20")).toThrow(
      "Montant en USD"
    );
    const csv = "Date;Libellé;Montant;Devise\n05/12/2026;Pain;-3,20;EUR\n06/12/2026;Bagel;-4;USD";
    expect(parseStatement(csv, "fr", "EUR")).toMatchObject({
      rows: [{ note: "Pain" }],
      problems: [{ rowNumber: 2, reason: "Montant en USD, alors que votre foyer compte en EUR." }]
    });
  });

  it("adds the fees, and sets aside what the bank refused or has not booked yet", () => {
    const csv = `Type,Started Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,2026-12-05 18:30:00,Hotel in Oslo,-90.00,0.50,EUR,COMPLETED,100.00
CARD_PAYMENT,2026-12-06 18:30:00,Taxi,-9.00,0.00,EUR,REVERTED,
CARD_PAYMENT,2026-12-07 18:30:00,Museum,-12.00,0.00,EUR,PENDING,
FEE,2026-12-08 08:00:00,Premium plan,0.00,7.99,EUR,COMPLETED,92.01`;
    expect(parseStatement(csv, "fr", "EUR")).toMatchObject({
      rows: [
        { type: "expense", amountCents: 9050, note: "Hotel in Oslo" },
        { type: "expense", amountCents: 799, note: "Premium plan" }
      ],
      problems: [
        { rowNumber: 2, reason: expect.stringContaining("REVERTED") },
        { rowNumber: 3, reason: expect.stringContaining("PENDING") }
      ]
    });
  });

  it("sets aside what is not a movement, and names the line that breaks the file", () => {
    const csv = "Compte 123\nDate;Libellé;Montant\n05/12/2026;Pain;-3,20\nSolde final;;12,00";
    expect(parseStatement(csv, "fr", "EUR")).toMatchObject({
      totalRows: 2,
      rows: [{ rowNumber: 1 }],
      problems: [{ rowNumber: 2, reason: expect.stringContaining("Solde final") }]
    });
    expect(() => read('Compte 123\nDate;Libellé;Montant\n05/12/2026;"Pain;-3,20')).toThrow(
      "ligne 3"
    );
  });

  it("leaves the other files to the template's rules", () => {
    for (const csv of [
      "date,type,category,amount\n2026-12-05,expense,autre,3",
      "date,amountCents,type,category,note\n2026-12-05,300,expense,autre,Pain",
      "05/12/2026;Pain;-3,20",
      ""
    ]) {
      expect(parseStatement(csv, "fr", "EUR")).toBeUndefined();
    }
  });
});
