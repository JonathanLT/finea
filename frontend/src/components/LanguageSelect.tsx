import { LANGUAGES, t, type Language } from "../lib/i18n.js";

interface Props {
  value: Language;
  disabled?: boolean;
  onChange: (language: Language) => void;
}

/** Each language is written in its own words, so that everyone finds theirs. */
export default function LanguageSelect({ value, disabled, onChange }: Props) {
  return (
    <label className="block">
      <span className="field-label">{t("Langue")}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Language)}
        className="field"
      >
        {Object.entries(LANGUAGES).map(([code, { name }]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
