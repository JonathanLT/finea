import { useState } from "react";
import type { SavingsGoal, SavingsGoalInput } from "../services/savingsGoalsApi.js";
import { centsFromInput, currencySymbol, smallestAmount } from "../lib/currency.js";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";

interface Props {
  initial?: SavingsGoal;
  onSubmit: (input: SavingsGoalInput) => Promise<unknown>;
  onCancel: () => void;
}

export default function SavingsGoalForm({ initial, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [noTarget, setNoTarget] = useState(initial != null && initial.targetAmountCents == null);
  const [targetAmount, setTargetAmount] = useState(
    initial?.targetAmountCents != null ? (initial.targetAmountCents / 100).toString() : ""
  );
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");

  const { error, pending, handleSubmit } = useSubmit(() =>
    onSubmit({
      name,
      targetAmountCents: noTarget ? null : centsFromInput(targetAmount),
      targetDate: targetDate || null
    })
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      <label>
        <span className="field-label">{t("Nom de l'objectif")}</span>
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
        <span className="field-label">{t("Montant cible ({symbol})", { symbol: currencySymbol() })}</span>
        <input
          type="number"
          inputMode="decimal"
          step={smallestAmount()}
          min={smallestAmount()}
          required={!noTarget}
          disabled={noTarget}
          value={targetAmount}
          onChange={(e) => setTargetAmount(e.target.value)}
          className="field tabular-nums"
        />
      </label>
      <label className="flex min-h-11 items-center gap-sm text-sm">
        <input
          type="checkbox"
          checked={noTarget}
          onChange={(e) => setNoTarget(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-primary"
        />
        {t("Pas de montant cible (épargne libre, sans limite)")}
      </label>
      <label>
        <span className="field-label">{t("Date cible (optionnel)")}</span>
        <input
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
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
          {initial ? t("Enregistrer") : t("Créer")}
        </button>
      </div>
    </form>
  );
}
