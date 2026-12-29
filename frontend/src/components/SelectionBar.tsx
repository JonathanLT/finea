import { useState } from "react";
import { ChevronDown, Circle, CircleCheck, Copy, Pencil, Trash2 } from "lucide-react";
import { errorMessage } from "../services/apiClient.js";
import { recordTransaction, sentTransactions } from "../services/pendingTransactions.js";
import { transactionsApi, type Transaction } from "../services/transactionsApi.js";
import { isoDay } from "../lib/dates.js";
import { useFoyer } from "./AppLayout.js";
import BulkEditForm from "./BulkEditForm.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Menu from "./Menu.js";
import Modal from "./Modal.js";
import { toast } from "./Toaster.js";
import { t } from "../lib/i18n.js";

/** Few enough to leave the server's database connections to the other members. */
const AT_ONCE = 5;

interface Props {
  selected: Transaction[];
  allSelected: boolean;
  /** While the rest of the list is on its way. */
  loading: boolean;
  onSelectAll: () => void;
  onSelect: (ids: string[]) => void;
  onClose: () => void;
}

/** Applies the actions of a row to every selected one (043). */
export default function SelectionBar({
  selected,
  allSelected,
  loading,
  onSelectAll,
  onSelect,
  onClose
}: Props) {
  const { me, foyer } = useFoyer();
  const [dialog, setDialog] = useState<"edit" | "copy" | "delete" | null>(null);
  const [copyDate, setCopyDate] = useState(isoDay());
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => setDialog(null);

  /** Never rejects: what fails stays selected, and the bar says why. */
  async function run(targets: Transaction[], action: (tx: Transaction) => Promise<unknown>) {
    setRunning(true);
    setError(null);
    const failed: string[] = [];
    let reason: unknown;
    let kept = false;
    for (let i = 0; i < targets.length; i += AT_ONCE) {
      const chunk = targets.slice(i, i + AT_ONCE);
      const results = await Promise.allSettled(chunk.map(action));
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          failed.push(chunk[index].id);
          reason = result.reason;
        } else if (result.value === false) {
          // A copy made offline (`recordTransaction`).
          kept = true;
        }
      });
    }
    const done = targets.length - failed.length;
    if (kept) toast(t("Transaction gardée sur cet appareil en attendant la connexion"));
    else if (done > 0) {
      toast(t("{count} transaction traitée|{count} transactions traitées", { count: done }));
    }
    if (failed.length > 0) {
      setError(
        t(
          "{count} transaction n'a pas été traitée : {reason}|{count} transactions n'ont pas été traitées : {reason}",
          { count: failed.length, reason: errorMessage(reason) }
        )
      );
    }
    onSelect(failed);
    setRunning(false);
    // Even after a failure: the list may show an outdated version.
    sentTransactions.set(sentTransactions.get() + 1);
  }

  const setVerified = (verified: boolean) =>
    run(
      selected.filter((tx) => tx.verified !== verified),
      (tx) => transactionsApi.setVerified(foyer.id, tx.id, verified, tx.version)
    );

  const linked = selected.filter((tx) => tx.linkedGoalEntryId).length;

  return (
    <div
      role="group"
      aria-label={t("Actions sur la sélection")}
      className="card sticky top-0 z-10 mt-sm px-lg py-xs"
    >
      <div className="flex flex-wrap items-center gap-x-lg text-sm">
        <label className="flex min-h-11 items-center gap-sm">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={loading || running}
            onChange={(e) => (e.target.checked ? onSelectAll() : onSelect([]))}
            className="h-5 w-5 accent-primary"
          />
          {t("Tout sélectionner")}
        </label>
        <span role="status" className="tabular-nums text-slate-blue">
          {running || loading
            ? t("Chargement…")
            : t("Sélection : {count}", { count: selected.length })}
        </span>
        <div className="ml-auto flex items-center gap-sm">
          <Menu
            label={t("Actions sur la sélection")}
            trigger={
              <span className="flex items-center gap-xs px-sm font-medium text-link">
                {t("Actions")} <ChevronDown size={16} aria-hidden="true" />
              </span>
            }
          >
            {running || selected.length === 0 ? (
              <p className="p-md text-slate-blue">
                {running ? t("Chargement…") : t("Sélectionnez au moins une transaction.")}
              </p>
            ) : (
              <>
                {selected.some((tx) => !tx.verified) && (
                  <button type="button" onClick={() => setVerified(true)} className="menu-item">
                    <CircleCheck size={18} aria-hidden="true" /> {t("Marquer comme vérifié")}
                  </button>
                )}
                {selected.some((tx) => tx.verified) && (
                  <button type="button" onClick={() => setVerified(false)} className="menu-item">
                    <Circle size={18} aria-hidden="true" /> {t("Retirer la vérification")}
                  </button>
                )}
                <button type="button" onClick={() => setDialog("edit")} className="menu-item">
                  <Pencil size={18} aria-hidden="true" /> {t("Modifier")}
                </button>
                <button type="button" onClick={() => setDialog("copy")} className="menu-item">
                  <Copy size={18} aria-hidden="true" /> {t("Dupliquer")}
                </button>
                <button
                  type="button"
                  onClick={() => setDialog("delete")}
                  className="menu-item text-expense-text"
                >
                  <Trash2 size={18} aria-hidden="true" /> {t("Supprimer")}
                </button>
              </>
            )}
          </Menu>
          <button type="button" onClick={onClose} disabled={running} className="link min-h-11">
            {t("Terminer")}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="pb-sm text-sm text-expense-text">
          {error}
        </p>
      )}

      <Modal open={dialog === "edit"} title={t("Modifier la sélection")} onClose={close}>
        <BulkEditForm
          transactions={selected}
          onSubmit={(changes) =>
            run(selected, (tx) =>
              transactionsApi.update(foyer.id, tx.id, changes, tx.version)
            ).then(close)
          }
          onCancel={close}
        />
      </Modal>
      <ConfirmDialog
        open={dialog === "copy"}
        title={t("Dupliquer la sélection")}
        confirmLabel={t("Dupliquer")}
        destructive={false}
        onConfirm={() =>
          run(selected, ({ type, category, amountCents, note, accountId, toAccountId }) =>
            recordTransaction(me.id, foyer.id, {
              type,
              category,
              amountCents,
              note: note ?? undefined,
              accountId,
              toAccountId,
              date: copyDate
            })
          )
        }
        onClose={close}
      >
        <label>
          <span className="field-label">{t("Date des copies")}</span>
          <input
            type="date"
            required
            value={copyDate}
            onChange={(e) => setCopyDate(e.target.value)}
            className="field"
          />
        </label>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("Supprimer la sélection ?")}
        confirmLabel={t("Supprimer")}
        onConfirm={() => run(selected, (tx) => transactionsApi.remove(foyer.id, tx.id, tx.version))}
        onClose={close}
      >
        <p>
          {t(
            "{count} transaction sera supprimée pour toujours.|{count} transactions seront supprimées pour toujours.",
            { count: selected.length }
          )}
        </p>
        {linked > 0 && (
          <p className="mt-sm">
            {t(
              "{count} alimente un objectif d'épargne, dont le montant baissera.|{count} alimentent un objectif d'épargne, dont le montant baissera.",
              { count: linked }
            )}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
