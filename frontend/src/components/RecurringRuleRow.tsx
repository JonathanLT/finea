import { useState } from "react";
import {
  CirclePause,
  CirclePlay,
  EllipsisVertical,
  Pencil,
  SkipForward,
  Trash2,
  Undo2
} from "lucide-react";
import { hasAccounts } from "../services/accountsApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import {
  FREQUENCY_LABELS,
  type RecurringRule,
  type RecurringRuleInput
} from "../services/recurringRulesApi.js";
import { formatDate } from "../lib/dates.js";
import { describeMovement, formatMovement } from "../lib/movements.js";
import CategoryIcon from "./CategoryIcon.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Menu from "./Menu.js";
import Modal from "./Modal.js";
import TransactionForm from "./TransactionForm.js";
import { t } from "../lib/i18n.js";

interface Props {
  rule: RecurringRule;
  /** Rejects when the change is refused, so the form can show why. */
  onEdit: (ruleId: string, changes: RecurringRuleInput, version: number) => Promise<unknown>;
  onToggleActive: (ruleId: string, active: boolean, version: number) => void;
  onSkip: (ruleId: string, date: string, version: number) => void;
  onRestoreSkipped: (ruleId: string, version: number) => void;
  onDelete: (ruleId: string, version: number) => Promise<unknown>;
}

export default function RecurringRuleRow({
  rule: r,
  onEdit,
  onToggleActive,
  onSkip,
  onRestoreSkipped,
  onDelete
}: Props) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const title = r.note || CATEGORY_LABELS[r.category];
  const next = r.nextOccurrenceDate;
  const skipped = r.skippedDates ?? [];
  const status = (
    <span
      className={`rounded-badge px-md py-xs text-xs font-medium ${
        next ? "bg-tint-green text-positive-text" : "bg-soft-gray/70 text-slate-blue"
      }`}
    >
      {!r.active ? t("Désactivée") : next ? t("Active") : t("Terminée")}
    </span>
  );

  return (
    <li className="row flex items-center gap-md px-lg py-lg">
      <CategoryIcon category={r.category} />
      <div className="min-w-0 flex-1">
        <p className="name font-medium">{title}</p>
        <p className="text-sm text-slate-blue">
          {FREQUENCY_LABELS[r.frequency]} •{" "}
          <span className="whitespace-nowrap tabular-nums">{formatMovement(r)}</span>
        </p>
        {hasAccounts() && <p className="text-xs text-slate-blue">{describeMovement(r)}</p>}
        {next && (
          <p className="text-xs text-slate-blue">
            {t("Prochaine échéance : {date}", { date: formatDate(next) })}
          </p>
        )}
        {skipped.length > 0 && (
          <p className="text-xs text-slate-blue">
            {t("Échéance sautée : {dates}|Échéances sautées : {dates}", {
              count: skipped.length,
              dates: skipped.map(formatDate).join(", ")
            })}
          </p>
        )}
        <div className="mt-sm flex sm:hidden">{status}</div>
      </div>
      <div className="hidden sm:block">{status}</div>
      <Menu
        label={t("Actions pour {name}", { name: title })}
        trigger={<EllipsisVertical size={20} aria-hidden="true" className="text-link" />}
      >
        <button
          type="button"
          onClick={() => onToggleActive(r.id, !r.active, r.version)}
          className="menu-item"
        >
          {r.active ? (
            <CirclePause size={18} aria-hidden="true" />
          ) : (
            <CirclePlay size={18} aria-hidden="true" />
          )}
          {r.active ? t("Désactiver") : t("Réactiver")}
        </button>
        {next && (
          <button type="button" onClick={() => onSkip(r.id, next, r.version)} className="menu-item">
            <SkipForward size={18} aria-hidden="true" className="shrink-0" />{" "}
            {t("Sauter la prochaine échéance")}
          </button>
        )}
        {skipped.length > 0 && (
          <button
            type="button"
            onClick={() => onRestoreSkipped(r.id, r.version)}
            className="menu-item"
          >
            <Undo2 size={18} aria-hidden="true" className="shrink-0" />{" "}
            {t("Rétablir l'échéance sautée|Rétablir les échéances sautées", {
              count: skipped.length
            })}
          </button>
        )}
        <button type="button" onClick={() => setEditing(true)} className="menu-item">
          <Pencil size={18} aria-hidden="true" /> {t("Modifier")}
        </button>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="menu-item text-expense-text"
        >
          <Trash2 size={18} aria-hidden="true" /> {t("Supprimer")}
        </button>
      </Menu>
      <ConfirmDialog
        open={deleting}
        title={t("Supprimer la récurrence « {name} » ?", { name: title })}
        confirmLabel={t("Supprimer")}
        onConfirm={() => onDelete(r.id, r.version)}
        onClose={() => setDeleting(false)}
      >
        {t("Les transactions déjà enregistrées sont conservées. Plus aucune ne sera créée.")}
      </ConfirmDialog>
      <Modal
        open={editing}
        title={t("Modifier la récurrence")}
        onClose={() => setEditing(false)}
        wide
      >
        <TransactionForm
          initial={{ ...r, date: r.startDate }}
          isExistingRule
          recurrence="always"
          onSubmit={({ date, ...input }, recurrence) =>
            onEdit(r.id, { ...input, ...recurrence!, startDate: date }, r.version).then(() =>
              setEditing(false)
            )
          }
          onCancel={() => setEditing(false)}
        />
      </Modal>
    </li>
  );
}
