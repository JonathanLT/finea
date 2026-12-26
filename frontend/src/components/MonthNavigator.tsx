import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonth, formatMonthLabel, shiftMonth } from "../lib/dates.js";
import { t } from "../lib/i18n.js";

interface Props {
  month: string;
  onChange: (month: string) => void;
}

/** Previous/current/next month controls for browsing the dashboard (US3). */
export default function MonthNavigator({ month, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-sm">
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, -1))}
        aria-label={t("Mois précédent")}
        className="btn btn-secondary px-md"
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-36 text-center text-sm font-medium first-letter:uppercase"
      >
        {formatMonthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, 1))}
        aria-label={t("Mois suivant")}
        className="btn btn-secondary px-md"
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {month !== currentMonth() && (
        <button
          type="button"
          onClick={() => onChange(currentMonth())}
          className="link min-h-11 px-sm"
        >
          {t("Revenir à ce mois-ci")}
        </button>
      )}
    </div>
  );
}
