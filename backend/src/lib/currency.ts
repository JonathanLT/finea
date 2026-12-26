import { z } from "zod";
import type { MessageKey } from "./i18n.js";

const KNOWN = new Set(Intl.supportedValuesOf("currency"));

/**
 * An ISO 4217 code. Amounts are stored in hundredths whatever the currency, so those divided
 * into thousandths (TND, KWD…) are refused rather than rounded.
 * shortcut: a currency without cents (XOF, JPY) shares that storage, hence a maximum of
 * 21 million per amount; move the amount columns to BIGINT if that gets too low.
 */
export const currencySchema = z.string().refine((code) => {
  if (!KNOWN.has(code)) return false;
  const format = new Intl.NumberFormat("fr", { style: "currency", currency: code });
  return format.resolvedOptions().maximumFractionDigits! <= 2;
}, "Cette devise n'est pas prise en charge." satisfies MessageKey);

/**
 * In hundredths: "1 234,50", "1234.5", "1'234.50", "1.234,50" or "1,234.50". Anything else is
 * refused rather than guessed: "1.234" is a thousand in Germany, and a little over one in England.
 */
export function parseAmount(text: string): number | undefined {
  // A point or a comma only groups thousands when the other one follows, as the decimal mark.
  const match =
    /^([+-]?(?:\d+|\d{1,3}(?:\.\d{3})+(?=,)|\d{1,3}(?:,\d{3})+(?=\.)))(?:[.,](\d{1,2}))?$/.exec(
      text.replace(/[\s'’]/g, "")
    );
  if (!match) return undefined;
  return Number(match[1].replace(/[.,]/g, "") + (match[2] ?? "").padEnd(2, "0"));
}

/** The same, for amounts that may carry their currency: "1 234,50 €" or "EUR 12", never "12 $". */
export function amountParser(currency: string) {
  const symbol = new Intl.NumberFormat("fr", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol"
  })
    .formatToParts(0)
    .find((part) => part.type === "currency")!
    .value.replace(/\s/g, "");
  return (text: string) =>
    parseAmount(text.replace(/\s/g, "").replace(symbol, "").replace(currency, ""));
}
