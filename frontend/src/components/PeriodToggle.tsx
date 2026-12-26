import { t } from "../lib/i18n.js";

const PERIODS = [
  { months: 3, label: t("{count} mois", { count: 3 }) },
  { months: 6, label: t("{count} mois", { count: 6 }) },
  { months: 12, label: t("1 an") }
];

interface Props {
  months: number;
  onChange: (months: number) => void;
}

export default function PeriodToggle({ months, onChange }: Props) {
  return (
    <div role="group" aria-label={t("Période")} className="flex rounded-badge bg-soft-gray/60">
      {PERIODS.map((p) => (
        <button
          key={p.months}
          type="button"
          aria-pressed={p.months === months}
          onClick={() => onChange(p.months)}
          className={`min-h-9 rounded-badge px-lg text-sm transition-colors duration-150 ${
            p.months === months ? "bg-primary font-medium text-white" : "hover:bg-soft-gray"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
