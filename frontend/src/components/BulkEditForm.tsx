import { useState } from "react";
import { accountName, accountOptions } from "../services/accountsApi.js";
import {
  CATEGORIES_BY_TYPE,
  CATEGORY_LABELS,
  type Transaction,
  type TransactionInput
} from "../services/transactionsApi.js";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";

interface Props {
  transactions: Transaction[];
  /** Given only the fields that were filled in. */
  onSubmit: (changes: Partial<TransactionInput>) => Promise<unknown>;
  onCancel: () => void;
}

/** Neither the amount nor the type: the same one everywhere would only distort the balance. */
export default function BulkEditForm({ transactions, onSubmit, onCancel }: Props) {
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("");
  const [account, setAccount] = useState("");
  const [date, setDate] = useState("");

  const types = new Set(transactions.map(({ type }) => type));
  const [type] = types;
  const sorted = types.size === 1 && type !== "transfer";
  const accounts = accountOptions(null, false);

  const changes: Partial<TransactionInput> = {
    ...(note.trim() && { note: note.trim() }),
    ...(category && { category }),
    ...(account && { accountId: account === "principal" ? null : account }),
    ...(date && { date })
  };
  const { pending, handleSubmit } = useSubmit(() => onSubmit(changes));

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      <p className="text-sm text-slate-blue">{t("Seuls les champs remplis changent.")}</p>
      <label>
        <span className="field-label">{t("Libellé (optionnel)")}</span>
        <input
          type="text"
          autoComplete="off"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="field"
        />
      </label>
      {sorted ? (
        <label>
          <span className="field-label">{t("Catégorie")}</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field">
            <option value="">{t("Ne pas changer")}</option>
            {CATEGORIES_BY_TYPE[type].map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm text-slate-blue">
          {t(
            "Pour changer aussi la catégorie, ne sélectionnez que des dépenses ou que des revenus."
          )}
        </p>
      )}
      {!types.has("transfer") && accounts.length > 1 && (
        <label>
          <span className="field-label">{t("Compte")}</span>
          <select value={account} onChange={(e) => setAccount(e.target.value)} className="field">
            <option value="">{t("Ne pas changer")}</option>
            {accounts.map((id) => (
              <option key={id} value={id ?? "principal"}>
                {accountName(id)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        <span className="field-label">{t("Date")}</span>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field"
        />
      </label>
      <div className="mt-sm flex flex-wrap justify-end gap-sm">
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          {t("Annuler")}
        </button>
        <button
          type="submit"
          disabled={pending || Object.keys(changes).length === 0}
          className="btn btn-primary"
        >
          {t("Enregistrer")}
        </button>
      </div>
    </form>
  );
}
