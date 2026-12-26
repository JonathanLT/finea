import { useState } from "react";
import { CloudOff, Trash2 } from "lucide-react";
import { discardPending, type PendingTransaction } from "../services/pendingTransactions.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { formatCents } from "../lib/currency.js";
import { formatDate, formatShortDate } from "../lib/dates.js";
import { describeMovement, formatMovement } from "../lib/movements.js";
import CategoryIcon from "./CategoryIcon.js";
import ConfirmDialog from "./ConfirmDialog.js";
import { t } from "../lib/i18n.js";

const title = ({ input }: PendingTransaction) => input.note || CATEGORY_LABELS[input.category];

/** Entries made offline, set apart until the foyer has them. */
export default function PendingTransactions({ entries }: { entries: PendingTransaction[] }) {
  const [deleting, setDeleting] = useState<PendingTransaction | null>(null);
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="pending-title" className="mt-lg">
      <h2 id="pending-title" className="mb-sm font-semibold">
        {t("En attente d'envoi")}
      </h2>
      <ul className="card divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center gap-md px-lg py-md">
            <CategoryIcon category={entry.input.category} />
            <div className="min-w-0 flex-1">
              <p className="name text-sm font-medium">{title(entry)}</p>
              <p className="text-xs text-slate-blue">
                {describeMovement(entry.input)} •{" "}
                <span className="whitespace-nowrap">{formatShortDate(entry.input.date)}</span>
              </p>
              <p
                className={`mt-xs flex items-center gap-xs text-xs ${entry.error ? "text-expense-text" : "text-warning-text"}`}
              >
                <CloudOff size={14} aria-hidden="true" className="shrink-0" />
                {entry.error
                  ? t("Non envoyée : {reason}", { reason: entry.error })
                  : t("Partira au retour de la connexion")}
              </p>
            </div>
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
              {formatMovement(entry.input)}
            </span>
            <button
              type="button"
              onClick={() => setDeleting(entry)}
              aria-label={t("Supprimer {name}", { name: title(entry) })}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-expense-text hover:bg-soft-gray/60"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        title={t("Supprimer cette transaction ?")}
        confirmLabel={t("Supprimer")}
        onConfirm={async () => discardPending(deleting!.id)}
        onClose={() => setDeleting(null)}
      >
        {deleting &&
          t("« {name} » du {date}, {amount}, sera supprimée pour toujours.", {
            name: title(deleting),
            date: formatDate(deleting.input.date),
            amount: formatCents(deleting.input.amountCents)
          })}
      </ConfirmDialog>
    </section>
  );
}
