import { useState } from "react";
import type { GoalEntryInput, GoalEntryType } from "../services/savingsGoalsApi.js";
import { centsFromInput, currencySymbol, smallestAmount } from "../lib/currency.js";
import { isoDay } from "../lib/dates.js";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";

interface Props {
  onSubmit: (input: GoalEntryInput) => Promise<unknown>;
  onCancel: () => void;
}

export default function GoalEntryForm({ onSubmit, onCancel }: Props) {
  const [type, setType] = useState<GoalEntryType>("contribution");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(isoDay());
  const [note, setNote] = useState("");

  const { error, pending, handleSubmit } = useSubmit(() =>
    onSubmit({ type, amountCents: centsFromInput(amount), date, note: note || undefined })
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      <label>
        <span className="field-label">{t("Type")}</span>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as GoalEntryType)}
          className="field"
        >
          <option value="contribution">{t("Versement")}</option>
          <option value="withdrawal">{t("Retrait")}</option>
        </select>
      </label>
      <label>
        <span className="field-label">{t("Montant ({symbol})", { symbol: currencySymbol() })}</span>
        <input
          type="number"
          inputMode="decimal"
          step={smallestAmount()}
          min={smallestAmount()}
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="field tabular-nums"
        />
      </label>
      <label>
        <span className="field-label">{t("Date")}</span>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field"
        />
      </label>
      <label>
        <span className="field-label">{t("Note (optionnel)")}</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="field"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
      <div className="mt-sm flex justify-between gap-sm">
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          {t("Annuler")}
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {t("Valider")}
        </button>
      </div>
    </form>
  );
}
