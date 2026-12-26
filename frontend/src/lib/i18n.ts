import type en from "../locales/en.js";

export const LANGUAGES = {
  fr: { name: "Français", locale: "fr-FR" },
  en: { name: "English", locale: "en-GB" },
  de: { name: "Deutsch", locale: "de-DE" },
  es: { name: "Español", locale: "es-ES" },
  it: { name: "Italiano", locale: "it-IT" },
  pt: { name: "Português", locale: "pt-PT" }
} as const;
export type Language = keyof typeof LANGUAGES;

type Key = keyof typeof en;
export type Messages = Record<Key, string>;

const STORAGE_KEY = "finea-language";
const isLanguage = (code: string | null): code is Language => code !== null && code in LANGUAGES;

const LOADERS: Record<Exclude<Language, "fr">, () => Promise<{ default: Messages }>> = {
  en: () => import("../locales/en.js"),
  de: () => import("../locales/de.js"),
  es: () => import("../locales/es.js"),
  it: () => import("../locales/it.js"),
  pt: () => import("../locales/pt.js")
};

export let language: Language = "fr";
export let locale: string = LANGUAGES.fr.locale;
let messages: Messages | null = null;
let plurals = new Intl.PluralRules(locale);

/** Must be done before the app's modules load: some of them translate their labels at import. */
export async function initLanguage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  language = isLanguage(stored)
    ? stored
    : (navigator.languages.map((code) => code.slice(0, 2)).find(isLanguage) ?? "fr");
  locale = LANGUAGES[language].locale;
  plurals = new Intl.PluralRules(locale);
  document.documentElement.lang = language;
  if (language !== "fr") messages = (await LOADERS[language]()).default;
}

export function setLanguage(next: Language) {
  localStorage.setItem(STORAGE_KEY, next);
  window.location.reload();
}

/**
 * Translates a French text, which is its own key. "{name}" is replaced by params.name, and
 * "one|many" picks a form from params.count.
 */
export function t(key: Key, params: Record<string, string | number> = {}): string {
  const [one, many = one] = (messages?.[key] ?? key).split("|");
  const text = plurals.select(Number(params.count ?? 1)) === "one" ? one : many;
  // French sets a non-breaking space before double punctuation and inside quotes.
  const typeset = messages ? text : text.replace(/ (?=[:;!?»%])|(?<=«) /g, "\u00a0");
  return typeset.replace(/\{(\w+)\}/g, (_, name) => {
    const value = params[name];
    return typeof value === "number" ? value.toLocaleString(locale) : value;
  });
}
