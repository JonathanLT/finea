import { locale } from "./i18n.js";

function formattersFor(currency: string) {
  const format = (options?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, ...options });
  const exact = format();
  return {
    exact,
    whole: format({ maximumFractionDigits: 0 }),
    signed: format({ signDisplay: "exceptZero" }),
    symbol: exact.formatToParts(0).find((part) => part.type === "currency")!.value,
    decimals: exact.resolvedOptions().maximumFractionDigits!
  };
}

let current = formattersFor("EUR");

/** Offered to choose from; the server accepts any currency divided into at most 100 parts. */
export const CURRENCIES = [
  "EUR",
  "CHF",
  "GBP",
  "USD",
  "CAD",
  "AUD",
  "NZD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "HUF",
  "RON",
  "TRY",
  "MAD",
  "DZD",
  "XOF",
  "XAF",
  "XPF",
  "ZAR",
  "JPY",
  "CNY",
  "INR",
  "BRL"
];
const currencyNames = new Intl.DisplayNames(locale, { type: "currency" });

/** "Franc suisse (CHF)" */
export function currencyLabel(code: string): string {
  const name = currencyNames.of(code)!;
  return `${name[0].toUpperCase()}${name.slice(1)} (${code})`;
}

/** Set by AppLayout with the foyer on screen: every amount shown belongs to it. */
export function setCurrency(code: string) {
  current = formattersFor(code);
}

/** Amounts are in hundredths whatever the currency, even one without cents. */
export function formatCents(amountCents: number): string {
  return current.exact.format(amountCents / 100);
}

export function formatWholeAmount(amountCents: number): string {
  return current.whole.format(amountCents / 100);
}

export function formatSignedCents(amountCents: number): string {
  return current.signed.format(amountCents / 100);
}

/** "12 %"; with a sign, "+12 %". */
export function formatPercent(value: number, signed = false): string {
  return (value / 100).toLocaleString(locale, {
    style: "percent",
    signDisplay: signed ? "exceptZero" : "auto"
  });
}

export function currencySymbol(): string {
  return current.symbol;
}

/** The smallest amount a member can type: 0.01, or 1 for a currency without cents. */
export function smallestAmount(): string {
  return current.decimals === 0 ? "1" : "0.01";
}

export function centsFromInput(amount: string): number {
  return Math.round(parseFloat(amount.replace(",", ".")) * 100);
}
