import { useState } from "react";
import { CircleCheck, Copy, EllipsisVertical, Paperclip, Pencil, Trash2 } from "lucide-react";
import type { Transaction, TransactionInput } from "../services/transactionsApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { formatCents } from "../lib/currency.js";
import { formatDate, formatDayMonth, isoDay } from "../lib/dates.js";
import { describeMovement, formatMovement, MOVEMENT_TONES } from "../lib/movements.js";
import { displayName } from "../lib/people.js";
import { useFoyer } from "./AppLayout.js";
import CategoryIcon from "./CategoryIcon.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Menu from "./Menu.js";
import Modal from "./Modal.js";
import ReceiptDialog from "./ReceiptDialog.js";
import RecordDialog from "./RecordDialog.js";
import TransactionForm from "./TransactionForm.js";
import VerifiedBadge from "./VerifiedBadge.js";
import { t } from "../lib/i18n.js";

interface Props {
  transaction: Transaction;
  /** Rejects when the change is refused, so the form can show why. */
  onEdit: (transactionId: string, changes: TransactionInput, version: number) => Promise<unknown>;
  onDelete: (transactionId: string, version: number) => Promise<unknown>;
  onToggleVerified: (transactionId: string, verified: boolean, version: number) => void;
  onReceiptChange: (message: string) => Promise<unknown>;
  /** Only while selecting: a checkbox then takes the place of the menu. */
  selection?: { checked: boolean; onChange: (checked: boolean) => void };
}

export default function TransactionRow({
  transaction: tx,
  onEdit,
  onDelete,
  onToggleVerified,
  onReceiptChange,
  selection
}: Props) {
  const { members } = useFoyer();
  const [editing, setEditing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showingReceipt, setShowingReceipt] = useState(false);
  const title = tx.note || CATEGORY_LABELS[tx.category];
  // Worth telling only when there is a choice; a former member is no longer listed.
  const author = members.length > 1 && members.find((m) => m.userId === tx.recordedByUserId);

  const toggleVerified = () => onToggleVerified(tx.id, !tx.verified, tx.version);

  const badges = (
    <>
      {tx.receipt && (
        <button
          type="button"
          onClick={() => setShowingReceipt(true)}
          className="link min-h-11 px-sm text-xs sm:min-h-0 sm:px-0"
        >
          <Paperclip size={16} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">{t("Justificatif")}</span>
        </button>
      )}
      <VerifiedBadge verified={tx.verified} onToggle={toggleVerified} />
    </>
  );

  return (
    <li
      className={`row flex items-center gap-md py-md pl-lg sm:pr-lg ${selection ? "pr-lg" : "pr-xs"}`}
    >
      {selection && (
        <label className="-mx-md flex min-h-11 min-w-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            aria-label={t("Sélectionner {name}", { name: title })}
            checked={selection.checked}
            onChange={(e) => selection.onChange(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
        </label>
      )}
      <CategoryIcon category={tx.category} />
      <div className="min-w-0 flex-1">
        <p className="name text-sm font-medium">{title}</p>
        <p className="text-xs text-slate-blue">
          {describeMovement(tx)} •{" "}
          <span className="whitespace-nowrap">{formatDayMonth(tx.date)}</span>
          {author && ` • ${author.firstName || displayName(author)}`}
        </p>
        <div className="mt-xs flex flex-row-reverse items-center justify-end gap-xs sm:hidden">
          {badges}
        </div>
      </div>
      <div className="hidden items-center gap-lg sm:flex">{badges}</div>
      <span
        className={`whitespace-nowrap text-right text-sm font-semibold tabular-nums sm:w-32 ${
          MOVEMENT_TONES[tx.type]
        }`}
      >
        {formatMovement(tx)}
      </span>
      {!selection && (
        <Menu
          label={t("Actions pour {name}", { name: title })}
          trigger={<EllipsisVertical size={20} aria-hidden="true" className="text-link" />}
        >
          <button type="button" onClick={toggleVerified} className="menu-item">
            <CircleCheck size={18} aria-hidden="true" />
            {tx.verified ? t("Retirer la vérification") : t("Marquer comme vérifié")}
          </button>
          <button type="button" onClick={() => setEditing(true)} className="menu-item">
            <Pencil size={18} aria-hidden="true" /> {t("Modifier")}
          </button>
          <button type="button" onClick={() => setCopying(true)} className="menu-item">
            <Copy size={18} aria-hidden="true" /> {t("Dupliquer")}
          </button>
          <button type="button" onClick={() => setShowingReceipt(true)} className="menu-item">
            <Paperclip size={18} aria-hidden="true" />
            {tx.receipt ? t("Voir le justificatif") : t("Joindre un justificatif")}
          </button>
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="menu-item text-expense-text"
          >
            <Trash2 size={18} aria-hidden="true" /> {t("Supprimer")}
          </button>
        </Menu>
      )}
      <ConfirmDialog
        open={deleting}
        title={t("Supprimer cette transaction ?")}
        confirmLabel={t("Supprimer")}
        onConfirm={() => onDelete(tx.id, tx.version)}
        onClose={() => setDeleting(false)}
      >
        {t("« {name} » du {date}, {amount}, sera supprimée pour toujours.", {
          name: title,
          date: formatDate(tx.date),
          amount: formatCents(tx.amountCents)
        })}
      </ConfirmDialog>
      <ReceiptDialog
        transaction={tx}
        title={title}
        open={showingReceipt}
        onClose={() => setShowingReceipt(false)}
        onChange={onReceiptChange}
      />
      <Modal
        open={editing}
        title={t("Modifier la transaction")}
        onClose={() => setEditing(false)}
        wide
      >
        <TransactionForm
          initial={tx}
          recurrence="never"
          onSubmit={(changes) => onEdit(tx.id, changes, tx.version).then(() => setEditing(false))}
          onCancel={() => setEditing(false)}
        />
      </Modal>
      <RecordDialog
        open={copying}
        title={t("Dupliquer la transaction")}
        initial={{ ...tx, date: isoDay() }}
        onClose={() => setCopying(false)}
      />
    </li>
  );
}
