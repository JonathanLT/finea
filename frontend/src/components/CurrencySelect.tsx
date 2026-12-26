import { CURRENCIES, currencyLabel } from "../lib/currency.js";
import { t } from "../lib/i18n.js";

interface Props {
  value: string;
  disabled?: boolean;
  onChange: (code: string) => void;
}

export default function CurrencySelect({ value, disabled, onChange }: Props) {
  // A foyer can have a currency that is no longer, or not yet, in the list.
  const options = [...new Set([value, ...CURRENCIES])]
    .map((code) => ({ code, label: currencyLabel(code) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return (
    <label className="block">
      <span className="field-label">{t("Devise")}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="field"
      >
        {options.map(({ code, label }) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
