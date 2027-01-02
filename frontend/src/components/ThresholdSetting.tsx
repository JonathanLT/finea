import { useState } from "react";
import { foyersApi } from "../services/foyersApi.js";
import { sentTransactions } from "../services/pendingTransactions.js";
import { centsFromInput, currencySymbol, smallestAmount } from "../lib/currency.js";
import { useSubmit } from "../lib/useSubmit.js";
import { useFoyer } from "./AppLayout.js";
import { toast } from "./Toaster.js";
import { t } from "../lib/i18n.js";

/** The balance below which every member is told (047 FR-017). */
export default function ThresholdSetting() {
  const { foyer, reload } = useFoyer();
  const [amount, setAmount] = useState(String((foyer.alertThresholdCents ?? 0) / 100));

  const { error, pending, handleSubmit } = useSubmit(async () => {
    await foyersApi.setAlertThreshold(foyer.id, centsFromInput(amount));
    toast(t("Seuil d'alerte enregistré"));
    // The bell counts the alerts again.
    sentTransactions.set(sentTransactions.get() + 1);
    await reload();
  });

  return (
    <form onSubmit={handleSubmit} className="mt-lg">
      <div className="flex max-w-md items-end gap-md">
        <label className="min-w-0 flex-1">
          <span className="field-label">
            {t("Seuil d'alerte ({symbol})", { symbol: currencySymbol() })}
          </span>
          <input
            type="number"
            min="0"
            step={smallestAmount()}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-describedby="threshold-hint"
            className="field tabular-nums"
          />
        </label>
        <button type="submit" disabled={pending} className="btn btn-secondary">
          {t("Enregistrer")}
        </button>
      </div>
      <p id="threshold-hint" className="mt-sm text-sm text-slate-blue">
        {t("Finéa prévient tous les membres quand le solde du foyer doit passer sous ce montant.")}
      </p>
      {error && (
        <p role="alert" className="mt-sm text-sm text-expense-text">
          {error}
        </p>
      )}
    </form>
  );
}
