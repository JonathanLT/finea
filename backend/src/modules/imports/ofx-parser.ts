import { amountParser } from "../../lib/currency.js";
import type { Language } from "../../lib/i18n.js";
import {
  assertSameCurrency,
  parseDate,
  readRows,
  understood,
  type ParseResult
} from "./csv-parser.js";
import { DEFAULT_CATEGORY } from "./statement-parser.js";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", nbsp: " " };

/** What follows a tag: version 1 of the format leaves it open, version 2 closes it. */
function valueOf(tag: string, text: string): string {
  const value = new RegExp(`<${tag}>([^<\r\n]*)`, "i").exec(text)?.[1] ?? "";
  return value
    .replace(/&(amp|lt|gt|nbsp);/g, (_, name) => ENTITIES[name])
    .replace(/\s+/g, " ")
    .trim();
}

/** "-1500.0000": here nothing separates the thousands, whatever the number of decimals. */
function decimalCents(text: string): number | undefined {
  const cents = Math.round(Number(text.replace(",", ".")) * 100);
  return text && Number.isFinite(cents) ? cents : undefined;
}

/**
 * Reads an OFX file (024), which banks offer for accounting software: its tags are the same
 * everywhere, unlike the columns of a CSV file. Undefined for any other file.
 */
export function parseOfx(
  text: string,
  language: Language,
  currency: string
): ParseResult | undefined {
  if (!/<OFX>/i.test(text)) return undefined;
  assertSameCurrency(valueOf("CURDEF", text), currency);
  const readAmount = amountParser(currency);
  const operations = [...text.matchAll(/<STMTTRN>(.*?)<\/STMTTRN>/gis)].map((match) => match[1]);

  return readRows(operations, language, (operation) => {
    const amount = valueOf("TRNAMT", operation);
    const movement = understood(readAmount(amount) ?? decimalCents(amount), amount, "amount");
    const type = movement < 0 ? "expense" : "income";
    // "20261231", often followed by a time.
    const date = valueOf("DTPOSTED", operation);
    const day = parseDate(date.replace(/^(\d{4})(\d{2})(\d{2}).*/, "$1-$2-$3"));
    // The name stops at 32 characters, and may only give the means of payment.
    const [name, memo] = [valueOf("NAME", operation), valueOf("MEMO", operation)];
    return {
      type,
      category: DEFAULT_CATEGORY[type],
      amountCents: Math.abs(movement),
      date: understood(day, date, "date"),
      note:
        (memo.includes(name) ? memo : name.includes(memo) ? name : `${name} ${memo}`) || undefined
    };
  });
}
