import { useState } from "react";
import { accountName, accountsApi, hasAccounts, type AccountId } from "../services/accountsApi.js";
import { sentTransactions } from "../services/pendingTransactions.js";
import { centsFromInput, currencySymbol, formatCents, smallestAmount } from "../lib/currency.js";
import { useSubmit } from "../lib/useSubmit.js";
import { useFoyer } from "./AppLayout.js";
import Modal from "./Modal.js";
import { toast } from "./Toaster.js";
import { t } from "../lib/i18n.js";

interface Props {
  /** Its balance is today's, as Finéa counts it; null while the dialog is closed. */
  account: { id: AccountId; balanceCents: number } | null;
  onClose: () => void;
}

/** Makes today's balance the one the bank shows. */
export default function BalanceDialog({ account, onClose }: Props) {
  return (
    <Modal
      open={account !== null}
      title={
        account && hasAccounts()
          ? t("Ajuster le solde : {name}", { name: accountName(account.id) })
          : t("Ajuster le solde")
      }
      onClose={onClose}
    >
      {account && <BalanceForm {...account} onClose={onClose} />}
    </Modal>
  );
}

function BalanceForm({
  id,
  balanceCents,
  onClose
}: NonNullable<Props["account"]> & Pick<Props, "onClose">) {
  const { foyer, reload } = useFoyer();
  const [amount, setAmount] = useState("");

  const { error, pending, handleSubmit } = useSubmit(async () => {
    await accountsApi.setBalance(foyer.id, id, centsFromInput(amount));
    onClose();
    toast(t("Solde ajusté"));
    sentTransactions.set(sentTransactions.get() + 1);
    await reload();
  });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      <p className="text-sm">
        {t(
          "Indiquez ce qu'affiche votre banque : Finéa corrige son solde de départ, sans ajouter de revenu ni de dépense."
        )}
      </p>
      <p className="text-sm text-slate-blue">
        {t("Finéa compte {balance} aujourd'hui, à partir d'un solde de départ de {opening}.", {
          balance: formatCents(balanceCents),
          opening: formatCents(
            (foyer.accounts?.find((account) => account.id === id) ?? foyer).openingBalanceCents
          )
        })}
      </p>
      <label>
        <span className="field-label">
          {t("Solde de votre compte aujourd'hui ({symbol})", { symbol: currencySymbol() })}
        </span>
        <input
          type="number"
          step={smallestAmount()}
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-describedby="balance-hint"
          className="field tabular-nums"
        />
      </label>
      <p id="balance-hint" className="text-xs text-slate-blue">
        {t("Sans l'argent de vos objectifs d'épargne. Négatif si vous êtes à découvert.")}
      </p>
      {error && (
        <p role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
      <div className="mt-sm flex justify-between gap-sm">
        <button type="button" onClick={onClose} className="btn btn-secondary">
          {t("Annuler")}
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {t("Enregistrer")}
        </button>
      </div>
    </form>
  );
}
