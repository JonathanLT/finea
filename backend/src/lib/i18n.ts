import type { Request } from "express";
import de from "../locales/de.js";
import en from "../locales/en.js";
import es from "../locales/es.js";
import it from "../locales/it.js";
import pt from "../locales/pt.js";

export const LANGUAGES = ["fr", "en", "de", "es", "it", "pt"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LOCALES: Record<Language, string> = {
  fr: "fr-FR",
  en: "en-GB",
  de: "de-DE",
  es: "es-ES",
  it: "it-IT",
  pt: "pt-PT"
};

/** A French text: it is its own key. */
export type MessageKey = keyof typeof en;

const MESSAGES: Partial<Record<Language, Record<MessageKey, string>>> = { de, en, es, it, pt };

export type MessageParams = Record<string, string | number>;

/**
 * "{name}" is replaced by params.name, and
 * "one|many" picks a form from params.count. Same rules as the frontend's src/lib/i18n.ts.
 */
export function translate(language: Language, key: MessageKey, params: MessageParams = {}): string {
  const [one, many = one] = (MESSAGES[language]?.[key] ?? key).split("|");
  const locale = LOCALES[language];
  const isOne = new Intl.PluralRules(locale).select(Number(params.count ?? 1)) === "one";
  const text = isOne ? one : many;
  // French sets a non-breaking space before double punctuation and inside quotes.
  const typeset = language === "fr" ? text.replace(/ (?=[:;!?»%])|(?<=«) /g, "\u00a0") : text;
  return typeset.replace(/\{(\w+)\}/g, (_, name) => {
    const value = params[name];
    return typeof value === "number" ? value.toLocaleString(locale) : value;
  });
}

/** The app sends the member's choice as Accept-Language. */
export function requestLanguage(req: Pick<Request, "acceptsLanguages">): Language {
  return (req.acceptsLanguages(...LANGUAGES) || "fr") as Language;
}

export function toLanguage(code: string | null): Language {
  return LANGUAGES.find((language) => language === code) ?? "fr";
}

export function formatAmount(
  language: Language,
  currency: string,
  amountCents: number,
  options?: Intl.NumberFormatOptions
): string {
  return new Intl.NumberFormat(LOCALES[language], {
    style: "currency",
    currency,
    ...options
  }).format(amountCents / 100);
}

export function formatDay(
  language: Language,
  date: Date,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }
): string {
  const text = date.toLocaleDateString(LOCALES[language], { ...options, timeZone: "UTC" });
  // Intl writes "1 décembre" where French and Italian say "the first".
  const first = { fr: "1er", it: "1º" }[language as string];
  return first ? text.replace(/^1(?!\d)/, first) : text;
}
