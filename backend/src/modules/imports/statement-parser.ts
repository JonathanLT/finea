import type { TransactionType } from "@prisma/client";
import { amountParser } from "../../lib/currency.js";
import { fold } from "../../lib/fold.js";
import { HttpError } from "../../lib/httpError.js";
import type { Language } from "../../lib/i18n.js";
import type { Categories } from "../categories/categories.service.js";
import type { BuiltInCategory } from "../transactions/transactions.validation.js";
import {
  assertSameCurrency,
  BUILT_IN_CATEGORIES,
  DELIMITERS,
  findColumn,
  findType,
  parseDate,
  readCsv,
  readRows,
  understood,
  type ParseResult
} from "./csv-parser.js";

/** Where a row goes until a member sorts its label. */
export const DEFAULT_CATEGORY = {
  expense: "autre",
  income: "autres_revenus",
  transfer: "virement"
} as const satisfies Record<TransactionType, BuiltInCategory>;

/** Banks write the number of the account and its balance above the line that names the columns. */
const MAX_LINES_BEFORE_HEADER = 50;

// How banks name their columns in the languages of the app, once reduced to lowercase words.
// The value date is left out: it only serves to compute interest.
const DATE = /^(?!.*(val|wert)).*(\bdate|\bdata\b|^f(echa)?\b|datum\b|^buchung(stag)?$)/;
const AMOUNT = /^(montante?|amount|betrag|umsatz in|importe|importo)\b|^(value|valor)$/;
const DEBIT =
  /^(debit|cargo|addebit|uscite|withdrawal|(paid|money) out|lastschrift|belastung)|^(soll|dare)$/;
const CREDIT =
  /^(credit|abono|accredit|entrate|deposit|(paid|money) in|gutschrift)|^(haben|avere)$/;
const CURRENCY = /^(devise|currency|wahrung|waehrung|divisa|valuta|moeda)$/;
const FEE = /^(fee|frais|gebuhr|gebuehr|comision|commissione|comissao)$/;
const STATE = /^(state|status|etat|statut|estado|stato)$/;
// Cancelled, refused, or pending, in which case a later statement holds it again.
const NOT_DONE =
  /^(pending|revert|declin|fail|cancel|an?nul|refus|rejet|echou|en attente|vorgemerkt|ausstehend|storn|abgelehnt|fehlgeschlagen|zuruck|ruckgangig|pendi?ente|rechaz|recus|in (attesa|sospeso)|rifiut)/;
// The most telling first: some banks cut the label short, or only put the means of payment in it.
const NOTES = [
  /^(name|payee|partner name|beneficiaire|nom (de la )?contrepartie|empfanger)$/,
  /^(counter ?party|zahlungsempfanger in|(auftraggeber|begue?nstigter)( (und )?\p{L}+)?)$/u,
  /^(libelle (de l )?operation|nature|detail)/,
  /^(libelle|label|intitule|designation|description|transaction description|memo)/,
  /^(concepto|movimiento|descri[pcz]|causale|operazione|beschreibung|verwendungszweck)/,
  /^((buchungs|avisierungs)text|communication)/
];

function findColumns(header: string[]) {
  const names = header.map((name) =>
    fold(name)
      .replace(/[^\p{L}]+/gu, " ")
      .trim()
  );
  const find = (pattern: RegExp) => names.findIndex((name) => pattern.test(name));
  const columns = {
    date: find(DATE),
    amount: find(AMOUNT),
    debit: find(DEBIT),
    credit: find(CREDIT),
    currency: find(CURRENCY),
    fee: find(FEE),
    state: find(STATE),
    notes: NOTES.map(find).filter((index) => index >= 0),
    type: header.findIndex((name) => findColumn(name) === "type"),
    category: header.findIndex((name) => findColumn(name) === "category")
  };
  const twoAmounts = columns.debit >= 0 && columns.credit >= 0;
  return columns.date >= 0 && (twoAmounts || columns.amount >= 0)
    ? { ...columns, twoAmounts }
    : undefined;
}

function findHeader(csv: string): { start: number; delimiter: string } | undefined {
  let count = 0;
  for (const { 0: line, index: start } of csv.matchAll(/[^\r\n]+/g)) {
    const delimiter = DELIMITERS.find((delimiter) => findColumns(line.split(delimiter)));
    if (delimiter) return { start, delimiter };
    if (++count === MAX_LINES_BEFORE_HEADER) return undefined;
  }
}

/**
 * Reads the file that a bank gives, as it is (024). Undefined for any other file, one that follows
 * the template of Finéa included.
 */
export function parseStatement(
  csv: string,
  language: Language,
  currency: string,
  categories: Categories = BUILT_IN_CATEGORIES
): ParseResult | undefined {
  const found = findHeader(csv);
  if (!found) return undefined;
  // Emptied rather than cut, so that an error names the right line of the file.
  const before = csv.slice(0, found.start).replace(/[^\r\n]/g, "");
  const [header, ...records] = readCsv<string[]>(before + csv.slice(found.start), {
    delimiter: found.delimiter,
    relax_column_count: true,
    relax_quotes: true,
    cast: (text) => text.trim() // the spaces inside the quotes too
  });
  const columns = findColumns(header);
  if (!columns) return undefined;

  // To a bank, "Virement" is a means of payment: the sign tells the rest.
  const typeOf = (record: string[]) => {
    const type = findType(record[columns.type] ?? "");
    return type === "transfer" ? undefined : type;
  };
  const typed = records.some(typeOf);
  if (typed && columns.category >= 0) return undefined;

  assertSameCurrency(header[columns.twoAmounts ? columns.debit : columns.amount], currency);
  const readAmount = amountParser(currency);

  const result = readRows(records, language, (record) => {
    assertSameCurrency(record[columns.currency] ?? "", currency);
    const state = record[columns.state] ?? "";
    if (NOT_DONE.test(fold(state))) {
      throw new HttpError(
        400,
        "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».",
        { state }
      );
    }
    const cents = (index: number) => {
      const text = record[index] ?? "";
      return understood(readAmount(text), text, "amount");
    };
    const filled = (index: number) => (record[index] ? Math.abs(cents(index)) : 0);
    const movement = columns.twoAmounts
      ? filled(columns.credit) - filled(columns.debit)
      : cents(columns.amount) - filled(columns.fee);
    const type = typeOf(record) ?? (movement < 0 ? "expense" : "income");
    const category = categories.find(record[columns.category] ?? "");
    const date = record[columns.date] ?? "";
    return {
      type,
      category: category && categories.matches(type, category) ? category : DEFAULT_CATEGORY[type],
      amountCents: Math.abs(movement),
      date: understood(parseDate(date), date, "date"),
      note: columns.notes
        .map((index) => record[index])
        .find(Boolean)
        ?.replace(/\s+/g, " ")
    };
  });

  const spends = result.rows.some((row) => row.type === "expense");
  if (!columns.twoAmounts && !typed && !spends && result.rows.length > 0) {
    throw new HttpError(
      400,
      "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu)."
    );
  }
  return result;
}
