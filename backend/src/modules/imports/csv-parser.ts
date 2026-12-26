import type { TransactionType } from "@prisma/client";
import { CsvError, parse, type Options } from "csv-parse/sync";
import { amountParser, currencySchema } from "../../lib/currency.js";
import { fold } from "../../lib/fold.js";
import { HttpError } from "../../lib/httpError.js";
import { LANGUAGES, translate, type Language, type MessageKey } from "../../lib/i18n.js";
import { accountsOf, type AccountId, type Accounts } from "../accounts/accounts.service.js";
import { categoriesOf, type Categories } from "../categories/categories.service.js";
import { TYPE_LABELS } from "../transactions/transactions.labels.js";
import { transactionFieldsSchema } from "../transactions/transactions.validation.js";

/** For a foyer without categories of its own. */
export const BUILT_IN_CATEGORIES = categoriesOf([]);
const MAIN_ACCOUNT_ONLY = accountsOf([]);

export interface ParsedRow {
  /** 1-based position of this row in the file, header excluded (FR-005). */
  rowNumber: number;
  /** Absent: the account that the member chose for the file. */
  accountId?: AccountId;
  toAccountId?: AccountId;
  type: TransactionType;
  category: string;
  amountCents: number;
  date: Date;
  note?: string;
  /** Present only when the file's "goalName" column is non-empty for this row (FR-012). */
  goalName?: string;
}

export interface ProblemRow {
  rowNumber: number;
  reason: string;
}

export interface ParseResult {
  totalRows: number;
  rows: ParsedRow[];
  problems: ProblemRow[];
}

/** The columns of a transactions file: what the export writes, and what the import reads. */
export const TRANSACTION_COLUMNS = {
  date: "Date",
  type: "Type",
  category: "Catégorie",
  amount: "Montant",
  note: "Libellé",
  goalName: "Objectif d'épargne",
  account: "Compte",
  toAccount: "Vers le compte"
} satisfies Record<string, MessageKey>;

/** Finds a key from itself or from its label in any language, whatever the case and accents. */
function keyFinder<K extends string>(labels: Record<K, MessageKey>) {
  const keys = new Map<string, K>();
  for (const key of Object.keys(labels) as K[]) {
    keys.set(fold(key), key);
    for (const language of LANGUAGES) keys.set(fold(translate(language, labels[key])), key);
  }
  return (text: string) => keys.get(fold(text));
}

export const findColumn = keyFinder(TRANSACTION_COLUMNS);
export const findType = keyFinder(TYPE_LABELS);

export const DELIMITERS = [",", ";", "\t"];

/** Whichever separates the most cells of the header: a decimal comma can only appear below it. */
function detectDelimiter(csv: string): string {
  const header = csv.slice(0, csv.search(/[\r\n]|$/));
  const count = (delimiter: string) => header.split(delimiter).length;
  return DELIMITERS.reduce((best, next) => (count(next) > count(best) ? next : best));
}

/** "2026-12-31" or, day first, "31/12/2026" or "31/12/26"; a time may follow. */
export function parseDate(text: string): Date | undefined {
  const [day] = text.split(/[\sT]/);
  // Not "26-12-05": some countries write the year first with dashes.
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4})|[/.](\d{2}))$/.exec(day);
  const iso = dayFirst
    ? `${dayFirst[3] ?? `20${dayFirst[4]}`}-${dayFirst[2].padStart(2, "0")}-${dayFirst[1].padStart(2, "0")}`
    : day;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const date = new Date(iso);
  // JavaScript turns the 31st of February into the 3rd of March.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? date : undefined;
}

/** RFC 4180-parses the text; says which line breaks it. */
export function readCsv<T>(csv: string, options: Options): T[] {
  try {
    return parse(csv, {
      bom: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
      trim: true,
      ...options
    }) as T[];
  } catch (err) {
    if (err instanceof CsvError && typeof err.lines === "number") {
      throw new HttpError(
        400,
        "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.",
        { line: err.lines }
      );
    }
    throw new HttpError(400, "Le fichier n'a pas pu être lu comme un CSV valide.");
  }
}

/** Refuses "USD", or a column named "Montant (USD)", for a foyer in euros: nothing is converted. */
export function assertSameCurrency(text: string, currency: string) {
  const codes: string[] = text.match(/\b[A-Z]{3}\b/g) ?? [];
  if (codes.includes(currency)) return;
  const other = codes.find((code) => currencySchema.safeParse(code).success);
  if (other) {
    throw new HttpError(400, "Montant en {other}, alors que votre foyer compte en {currency}.", {
      other,
      currency
    });
  }
}

/**
 * Reads a file that follows the template, and validates each row against the same rules a
 * hand-entered transaction follows (data-model.md Preview/Confirm Algorithm steps 1-2,
 * FR-005). A row that doesn't parse becomes a problem identified by its position, never
 * guessed or silently dropped.
 */
export function parseImportCsv(
  csv: string,
  language: Language,
  currency: string,
  categories: Categories = BUILT_IN_CATEGORIES,
  accounts: Accounts = MAIN_ACCOUNT_ONLY
): ParseResult {
  let header: string[] = [];
  let columns: string[] = [];
  const records = readCsv<Record<string, string>>(csv, {
    columns: (names: string[]) => {
      header = names;
      // The export names the currency in the header: "Montant (EUR)".
      columns = names.map((name) => findColumn(name.replace(/\(.*\)/, "")) ?? name);
      return columns;
    },
    delimiter: detectDelimiter(csv)
  });

  const missing = (["date", "type", "category", "amount"] as const).filter(
    (key) => !columns.includes(key) && !(key === "amount" && columns.includes("amountCents"))
  );
  if (missing.length > 0) {
    // A date and signed amounts are enough: the file is then read as a statement (024).
    const essential = missing.filter((key) => key === "date" || key === "amount");
    throw new HttpError(400, "Il manque des colonnes dans ce fichier : {columns}.", {
      columns: (essential.length > 0 ? essential : missing)
        .map((key) => translate(language, TRANSACTION_COLUMNS[key]))
        .join(", ")
    });
  }
  assertSameCurrency(header[columns.indexOf("amount")] ?? "", currency);

  const readAmount = amountParser(currency);
  return readRows(records, language, (record) =>
    parseRecord(record, readAmount, categories, accounts)
  );
}

type RowFields = Omit<ParsedRow, "rowNumber">;

/** What `read` cannot understand, or what a member could not have typed, becomes a problem. */
export function readRows<T>(
  records: T[],
  language: Language,
  read: (record: T) => RowFields
): ParseResult {
  const rows: ParsedRow[] = [];
  const problems: ProblemRow[] = [];

  records.forEach((record, index) => {
    const rowNumber = index + 1;
    try {
      const { goalName, ...fields } = read(record);
      const parsed = transactionFieldsSchema.safeParse(fields);
      if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message as MessageKey);
      rows.push({ rowNumber, ...parsed.data, goalName });
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      problems.push({ rowNumber, reason: err.messageIn(language) });
    }
  });

  return { totalRows: records.length, rows, problems };
}

function parseRecord(
  record: Record<string, string>,
  readAmount: ReturnType<typeof amountParser>,
  categories: Categories,
  accounts: Accounts
): RowFields {
  const cents = record.amountCents && /^-?\d+$/.test(record.amountCents);
  const type = understood(findType(record.type), record.type, "type");
  const category = understood(categories.find(record.category), record.category, "category");
  categories.assertMatches(type, category);
  // Without other accounts, a column of that name says something else.
  const account = (text = "") =>
    text && accounts.own.length > 0 ? understood(accounts.find(text), text, "account") : undefined;
  const from = account(record.account);
  const to = type === "transfer" ? account(record.toAccount) : undefined;
  accounts.assertMatches({ type, accountId: from, toAccountId: to });
  return {
    accountId: from,
    toAccountId: to,
    type,
    category,
    amountCents: understood(
      cents ? Number(record.amountCents) : readAmount(record.amount ?? ""),
      record.amount ?? record.amountCents,
      "amount"
    ),
    date: understood(parseDate(record.date), record.date, "date"),
    note: withoutQuote(record.note),
    goalName: withoutQuote(record.goalName)
  };
}

const NOT_UNDERSTOOD = {
  type: "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.",
  category: "La catégorie « {text} » est inconnue.",
  account: "Le compte « {text} » est inconnu.",
  amount: "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.",
  date: "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026."
} satisfies Record<string, MessageKey>;

export function understood<T>(
  value: T | undefined,
  text: string,
  column: keyof typeof NOT_UNDERSTOOD
): T {
  if (value !== undefined) return value;
  throw text
    ? new HttpError(400, NOT_UNDERSTOOD[column], { text })
    : new HttpError(400, "Il manque une valeur sur cette ligne.");
}

/** Removes the quote that the export adds before what a spreadsheet would run as a formula. */
function withoutQuote(text = ""): string | undefined {
  return text.replace(/^'(?=[=+\-@])/, "") || undefined;
}
