import { Link } from "react-router-dom";
import type { MissingOccurrence } from "../services/importsApi.js";
import { formatCents } from "../lib/currency.js";
import { formatDate } from "../lib/dates.js";
import { t } from "../lib/i18n.js";
import { useFoyer } from "./AppLayout.js";

interface Props {
  occurrences: MissingOccurrence[];
  /** Whether each leads to its transaction: leaving the preview would lose it. */
  linked?: boolean;
}

/** What Finéa recorded by itself and the statement does not hold: it may count twice. */
export default function MissingOccurrences({ occurrences, linked = false }: Props) {
  const { foyer } = useFoyer();
  if (occurrences.length === 0) return null;
  const title = t("Échéances absentes du relevé");
  return (
    <div className="mt-lg">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-xs max-w-2xl text-sm text-slate-blue">
        {t(
          "Finéa les a enregistrées, mais aucune ligne du relevé n'a le même montant. Si ce montant a changé, supprimez-les une fois l'import terminé : elles compteraient deux fois."
        )}
      </p>
      <ul
        tabIndex={0}
        aria-label={title}
        className="mt-xs max-h-72 divide-y divide-line overflow-y-auto text-sm [overflow-wrap:anywhere]"
      >
        {occurrences.map(({ id, label, amountCents, date }) => {
          const text = `${label}, ${formatCents(amountCents)}, ${formatDate(date)}`;
          return (
            <li key={id} className="py-sm">
              {linked ? (
                <Link
                  to={`/foyers/${foyer.id}/transactions?dateFrom=${date}&dateTo=${date}`}
                  className="link"
                >
                  {text}
                </Link>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
