import { useEffect, useState } from "react";
import { EllipsisVertical, History, Pencil, PiggyBank, Star, Trash2 } from "lucide-react";
import type {
  GoalEntry,
  GoalEntryInput,
  SavingsGoal,
  SavingsGoalInput
} from "../services/savingsGoalsApi.js";
import { formatCents, formatPercent, formatSignedCents } from "../lib/currency.js";
import { formatDate } from "../lib/dates.js";
import { monthlyEffortCents } from "../lib/insights.js";
import ConfirmDialog from "./ConfirmDialog.js";
import GoalEntryForm from "./GoalEntryForm.js";
import Menu from "./Menu.js";
import Modal from "./Modal.js";
import SavingsGoalForm from "./SavingsGoalForm.js";
import { t } from "../lib/i18n.js";

interface Props {
  goal: SavingsGoal;
  /** All reject when the change is refused, so the form (or an alert) can show why. */
  onEdit: (goalId: string, changes: SavingsGoalInput, version: number) => Promise<unknown>;
  onRecordEntry: (goalId: string, input: GoalEntryInput, version: number) => Promise<unknown>;
  onDelete: (goalId: string, version: number) => Promise<unknown>;
  onSetDefault: (goalId: string, isDefault: boolean, version: number) => void;
  onLoadEntries: (goalId: string) => Promise<GoalEntry[]>;
}

export default function SavingsGoalRow({
  goal: g,
  onEdit,
  onRecordEntry,
  onDelete,
  onSetDefault,
  onLoadEntries
}: Props) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [contributing, setContributing] = useState(false);
  const [viewingHistory, setViewingHistory] = useState(false);
  const effortCents = monthlyEffortCents(g);

  return (
    <li className="row px-lg py-lg">
      <div className="flex flex-wrap items-center gap-md">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint-gold text-champagne-dark"
        >
          <PiggyBank size={20} />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="name font-medium">{g.name}</p>
          {g.targetDate && (
            <p className="text-xs text-slate-blue">
              {t("Échéance : {date}", { date: formatDate(g.targetDate) })}
            </p>
          )}
        </div>
        {g.isDefault && (
          <span className="rounded-badge bg-tint-gold px-md py-xs text-xs font-medium text-warning-text">
            <Star size={14} aria-hidden="true" className="-mt-px inline" /> {t("Par défaut")}
          </span>
        )}
        {g.achieved && (
          <span className="rounded-badge bg-tint-green px-md py-xs text-xs font-medium text-positive-text">
            {t("✓ Objectif atteint")}
          </span>
        )}
        {g.overdue && (
          <span className="rounded-badge bg-tint-red px-md py-xs text-xs font-medium text-expense-text">
            {t("Échéance dépassée")}
          </span>
        )}
        <div className="ml-auto flex items-center gap-md">
          <button type="button" onClick={() => setContributing(true)} className="btn btn-secondary">
            {t("Versement / retrait")}
          </button>
          <Menu
            label={t("Actions pour {name}", { name: g.name })}
            trigger={<EllipsisVertical size={20} aria-hidden="true" className="text-link" />}
          >
            <button type="button" onClick={() => setEditing(true)} className="menu-item">
              <Pencil size={18} aria-hidden="true" /> {t("Modifier")}
            </button>
            <button
              type="button"
              onClick={() => onSetDefault(g.id, !g.isDefault, g.version)}
              className="menu-item"
            >
              <Star size={18} aria-hidden="true" />
              {g.isDefault
                ? t("Retirer des virements par défaut")
                : t("Définir comme virement par défaut")}
            </button>
            <button type="button" onClick={() => setViewingHistory(true)} className="menu-item">
              <History size={18} aria-hidden="true" /> {t("Historique")}
            </button>
            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="menu-item text-expense-text"
            >
              <Trash2 size={18} aria-hidden="true" /> {t("Supprimer")}
            </button>
          </Menu>
        </div>
      </div>

      {g.progressPercent != null && (
        <div
          aria-hidden="true"
          className="mt-md h-2 w-full overflow-hidden rounded-full bg-soft-gray"
        >
          <div
            className="h-full rounded-full bg-champagne-dark"
            style={{ width: `${Math.min(100, Math.max(0, g.progressPercent))}%` }}
          />
        </div>
      )}
      <p className="mt-sm text-sm tabular-nums text-slate-blue">
        {g.targetAmountCents != null
          ? t("{saved} sur {target} ({percent})", {
              saved: formatCents(g.savedAmountCents),
              target: formatCents(g.targetAmountCents),
              percent: formatPercent(g.progressPercent!)
            })
          : t("{saved} épargnés", { saved: formatCents(g.savedAmountCents) })}
      </p>
      {effortCents !== null && (
        <p className="text-sm tabular-nums text-slate-blue">
          {t("Encore {missing}, soit {monthly} par mois jusqu'à l'échéance.", {
            missing: formatCents(g.targetAmountCents! - g.savedAmountCents),
            monthly: formatCents(effortCents)
          })}
        </p>
      )}

      <ConfirmDialog
        open={deleting}
        title={t("Supprimer l'objectif « {name} » ?", { name: g.name })}
        confirmLabel={t("Supprimer")}
        onConfirm={() => onDelete(g.id, g.version)}
        onClose={() => setDeleting(false)}
      >
        {t(
          "L'historique de ses versements et retraits sera supprimé pour toujours. Le montant épargné revient dans le solde du foyer."
        )}
      </ConfirmDialog>
      <Modal open={editing} title={t("Modifier l'objectif")} onClose={() => setEditing(false)}>
        <SavingsGoalForm
          initial={g}
          onSubmit={(changes) => onEdit(g.id, changes, g.version).then(() => setEditing(false))}
          onCancel={() => setEditing(false)}
        />
      </Modal>
      <Modal
        open={contributing}
        title={t("Versement ou retrait : {name}", { name: g.name })}
        onClose={() => setContributing(false)}
      >
        <GoalEntryForm
          onSubmit={(input) =>
            onRecordEntry(g.id, input, g.version).then(() => setContributing(false))
          }
          onCancel={() => setContributing(false)}
        />
      </Modal>
      <Modal
        open={viewingHistory}
        title={t("Historique : {name}", { name: g.name })}
        onClose={() => setViewingHistory(false)}
      >
        <GoalHistoryList goalId={g.id} onLoadEntries={onLoadEntries} />
      </Modal>
    </li>
  );
}

function GoalHistoryList({
  goalId,
  onLoadEntries
}: {
  goalId: string;
  onLoadEntries: (goalId: string) => Promise<GoalEntry[]>;
}) {
  const [entries, setEntries] = useState<GoalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onLoadEntries(goalId)
      .then(setEntries)
      .catch(() => setError(t("Impossible de charger l'historique de cet objectif.")));
  }, [goalId, onLoadEntries]);

  if (error)
    return (
      <p role="alert" className="text-sm text-expense-text">
        {error}
      </p>
    );
  if (!entries) return <p className="text-sm text-slate-blue">{t("Chargement…")}</p>;
  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-blue">{t("Aucun versement ou retrait pour l'instant.")}</p>
    );
  }

  return (
    <ul className="flex flex-col gap-sm">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex items-center justify-between gap-md border-b border-line pb-sm last:border-0"
        >
          <div>
            <p className="text-sm">
              {entry.type === "contribution" ? t("Versement") : t("Retrait")},{" "}
              {formatDate(entry.date)}
            </p>
            {entry.note && <p className="text-xs text-slate-blue">{entry.note}</p>}
          </div>
          <div className="flex items-center gap-sm">
            <span className="rounded-badge bg-soft-gray/70 px-md py-xs text-xs font-medium text-slate-blue">
              {entry.origin === "automatic" ? t("Automatique") : t("Manuel")}
            </span>
            <span className="tabular-nums">
              {formatSignedCents(
                entry.type === "contribution" ? entry.amountCents : -entry.amountCents
              )}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
