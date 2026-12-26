import { useState } from "react";
import { Landmark, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import {
  ACCOUNT_KINDS,
  accountsApi,
  type Account,
  type AccountKind
} from "../services/accountsApi.js";
import { centsFromInput, currencySymbol, smallestAmount } from "../lib/currency.js";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";
import { useFoyer } from "./AppLayout.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Modal from "./Modal.js";
import TextFieldsForm from "./TextFieldsForm.js";
import { toast } from "./Toaster.js";

/** The accounts besides the main one (033). Their balances are on the dashboard. */
export default function AccountSettings() {
  const { foyer, reload } = useFoyer();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountKind>("current");
  const [balance, setBalance] = useState("");
  const [renamed, setRenamed] = useState<Account | null>(null);
  const [deleted, setDeleted] = useState<Account | null>(null);
  const own = (foyer.accounts ?? []).filter(({ archived }) => !archived);

  const { error, pending, handleSubmit } = useSubmit(() =>
    accountsApi
      .create(foyer.id, name.trim(), kind, centsFromInput(balance))
      .then(reload)
      .then(() => {
        setName("");
        setBalance("");
        toast(t("Compte ajouté"));
      })
  );

  return (
    <>
      <p className="mb-lg text-sm text-slate-blue">
        {t(
          "Vous avez un compte principal. Ajoutez les autres pour suivre leur solde et noter les virements de l'un à l'autre, qui ne sont ni des dépenses ni des revenus. L'argent d'un compte d'épargne reste en dehors du solde du foyer."
        )}
      </p>
      {own.length > 0 && (
        <ul className="mb-lg divide-y divide-line border-y border-line">
          {own.map((account) => {
            const Icon = account.kind === "savings" ? PiggyBank : Landmark;
            return (
              <li key={account.id} className="flex items-center gap-md py-sm">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint-blue text-real-line"
                >
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="name block font-medium">{account.name}</span>
                  <span className="block text-xs text-slate-blue">
                    {ACCOUNT_KINDS[account.kind]}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={t("Renommer {name}", { name: account.name })}
                  onClick={() => setRenamed(account)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:bg-soft-gray/60"
                >
                  <Pencil size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={t("Supprimer {name}", { name: account.name })}
                  onClick={() => setDeleted(account)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:bg-soft-gray/60"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 items-end gap-md sm:grid-cols-2">
        <label>
          <span className="field-label">{t("Nouveau compte")}</span>
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field"
          />
        </label>
        <label>
          <span className="field-label">{t("Type")}</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as AccountKind)}
            className="field"
          >
            {Object.entries(ACCOUNT_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">
            {t("Son solde aujourd'hui ({symbol})", { symbol: currencySymbol() })}
          </span>
          <input
            type="number"
            step={smallestAmount()}
            required
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="field tabular-nums"
          />
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary justify-self-start">
          <Plus size={18} aria-hidden="true" /> {t("Ajouter")}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}

      <Modal
        open={renamed !== null}
        title={t("Renommer le compte")}
        onClose={() => setRenamed(null)}
      >
        {renamed && (
          <TextFieldsForm
            fields={[{ name: "name", label: t("Nom"), initial: renamed.name }]}
            submitLabel={t("Enregistrer")}
            onSubmit={(values) =>
              accountsApi
                .rename(foyer.id, renamed.id, values.name)
                .then(reload)
                .then(() => {
                  setRenamed(null);
                  toast(t("Compte renommé"));
                })
            }
            onCancel={() => setRenamed(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={deleted !== null}
        title={t("Supprimer le compte « {name} » ?", { name: deleted?.name ?? "" })}
        confirmLabel={t("Supprimer")}
        onConfirm={() =>
          accountsApi
            .remove(foyer.id, deleted!.id)
            .then(reload)
            .then(() => toast(t("Compte supprimé")))
        }
        onClose={() => setDeleted(null)}
      >
        {t(
          "S'il a déjà servi, son solde doit être à zéro : il ne sera plus proposé, et ses mouvements resteront dans l'historique."
        )}
      </ConfirmDialog>
    </>
  );
}
