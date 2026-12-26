import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp } from "lucide-react";
import { accountOptions, hasAccounts, isSavings, type AccountId } from "../services/accountsApi.js";
import {
  CATEGORIES_BY_TYPE,
  CATEGORY_LABELS,
  categoryOptions,
  transactionsApi,
  type TransactionInput,
  type TransactionType
} from "../services/transactionsApi.js";
import { FREQUENCY_LABELS, type RecurringFrequency } from "../services/recurringRulesApi.js";
import { centsFromInput, currencySymbol, smallestAmount } from "../lib/currency.js";
import { isoDay } from "../lib/dates.js";
import { useSubmit } from "../lib/useSubmit.js";
import AccountSelect from "./AccountSelect.js";
import { useFoyer } from "./AppLayout.js";
import { categoryIcon } from "./CategoryIcon.js";
import { t } from "../lib/i18n.js";

export interface Recurrence {
  frequency: RecurringFrequency;
  endDate: string | null;
}

interface Props {
  /** An existing transaction, or a recurring rule with its start date as `date`. */
  initial?: Omit<TransactionInput, "note"> & {
    note: string | null;
    frequency?: RecurringFrequency;
    endDate?: string | null;
  };
  /** Whether `initial` is an existing rule: its start date anchors what it already recorded. */
  isExistingRule?: boolean;
  defaultType?: TransactionType;
  /** Whether the entry never repeats, always does, or lets the member choose. */
  recurrence: "never" | "optional" | "always";
  onSubmit: (input: TransactionInput, recurrence?: Recurrence) => Promise<unknown>;
  onCancel: () => void;
}

const TYPES = [
  {
    value: "expense",
    label: t("Dépense"),
    Icon: ArrowUp,
    disc: "bg-tint-red text-expense-text",
    line: "border-expense-text"
  },
  {
    value: "income",
    label: t("Revenu"),
    Icon: ArrowDown,
    disc: "bg-tint-green text-positive-text",
    line: "border-positive-text"
  },
  {
    value: "transfer",
    label: t("Virement"),
    Icon: ArrowLeftRight,
    disc: "bg-tint-blue text-real-line",
    line: "border-real-line"
  }
] as const;

/** Body of the add/edit modal, for one-off transactions and recurring rules alike. */
export default function TransactionForm({
  initial,
  isExistingRule = false,
  defaultType = "expense",
  recurrence,
  onSubmit,
  onCancel
}: Props) {
  const { foyer } = useFoyer();
  const listId = useId();
  const [labels, setLabels] = useState<Awaited<ReturnType<typeof transactionsApi.labels>>>([]);
  const [type, setType] = useState<TransactionType>(initial?.type ?? defaultType);
  const [category, setCategory] = useState(initial?.category ?? CATEGORIES_BY_TYPE[defaultType][0]);
  const [accountId, setAccountId] = useState<AccountId>(initial?.accountId ?? null);
  const [toAccountId, setToAccountId] = useState<AccountId>(
    // The first besides the main one, where most transfers go.
    initial?.type === "transfer" ? initial.toAccountId! : (accountOptions(null, true)[1] ?? null)
  );
  const [amount, setAmount] = useState(initial ? (initial.amountCents / 100).toString() : "");
  const [date, setDate] = useState(initial?.date ?? isoDay());
  const [note, setNote] = useState(initial?.note ?? "");
  const [repeats, setRepeats] = useState(recurrence === "always");
  const [frequency, setFrequency] = useState<RecurringFrequency>(initial?.frequency ?? "monthly");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  /** Whether the member chose the category, which their label then no longer changes. */
  const [chosen, setChosen] = useState(Boolean(initial));

  useEffect(() => {
    // Only an aid: the form does without it.
    transactionsApi.labels(foyer.id).then(setLabels, () => undefined);
  }, [foyer.id]);

  const ownLabels = labels.filter((label) => label.type === type);

  const { error, pending, handleSubmit } = useSubmit(() =>
    onSubmit(
      {
        type,
        category,
        amountCents: centsFromInput(amount),
        date,
        note: note.trim(),
        ...(hasAccounts() && {
          accountId,
          toAccountId: type === "transfer" ? toAccountId : null
        })
      },
      repeats ? { frequency, endDate: endDate || null } : undefined
    )
  );

  function handleTypeChange(next: TransactionType) {
    setType(next);
    setCategory(CATEGORIES_BY_TYPE[next][0]);
    setChosen(false);
    if (next !== "transfer" && isSavings(accountId)) setAccountId(null);
  }

  function handleNoteChange(next: string) {
    setNote(next);
    const text = next.trim().toLowerCase();
    const known = ownLabels.find((label) => label.note.toLowerCase() === text);
    if (known && !chosen && CATEGORIES_BY_TYPE[type].includes(known.category)) {
      setCategory(known.category);
    }
  }

  // Without a second account there is nowhere to transfer to.
  const types = TYPES.filter(({ value }) => value !== "transfer" || hasAccounts());
  const PreviewIcon = categoryIcon(category);

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-xl md:grid-cols-[minmax(0,1fr)_15rem]"
    >
      <div className="flex flex-col gap-md">
        <fieldset
          className={`grid rounded-field border border-line bg-ivory px-md ${
            types.length > 2 ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          <legend className="sr-only">{t("Type")}</legend>
          {types.map(({ value, label, Icon, disc, line }) => (
            <label
              key={value}
              className={`flex min-h-[52px] cursor-pointer items-center justify-center gap-sm border-b-2 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-link ${
                type === value ? `font-semibold ${line}` : "border-transparent"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={value}
                checked={type === value}
                onChange={() => handleTypeChange(value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-7 w-7 items-center justify-center rounded-full ${disc}`}
              >
                <Icon size={16} />
              </span>
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          <span className="field-label">{t("Libellé (optionnel)")}</span>
          <input
            type="text"
            list={listId}
            autoComplete="off"
            value={note}
            onChange={(e) => handleNoteChange(e.target.value)}
            className="field"
          />
          {/* From the first letter: an iPhone would open the whole list over the form. */}
          <datalist id={listId}>
            {note &&
              [...new Set(ownLabels.map((label) => label.note))].map((label) => (
                <option key={label} value={label} />
              ))}
          </datalist>
        </label>
        {type === "transfer" ? (
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
            <AccountSelect
              label={t("Depuis")}
              value={accountId}
              withSavings
              onChange={setAccountId}
            />
            <AccountSelect
              label={t("Vers")}
              value={toAccountId}
              withSavings
              onChange={setToAccountId}
            />
          </div>
        ) : (
          <>
            <label>
              <span className="field-label">{t("Catégorie")}</span>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as typeof category);
                  setChosen(true);
                }}
                className="field"
              >
                {categoryOptions(type, category).map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            {accountOptions(accountId, false).length > 1 && (
              <AccountSelect label={t("Compte")} value={accountId} onChange={setAccountId} />
            )}
          </>
        )}
        <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
          <label>
            <span className="field-label">{t("Montant")}</span>
            <span className="relative block">
              <input
                type="number"
                inputMode="decimal"
                step={smallestAmount()}
                min={smallestAmount()}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="field pr-3xl tabular-nums"
              />
              <span aria-hidden="true" className="absolute right-md top-3 text-sm">
                {currencySymbol()}
              </span>
            </span>
          </label>
          <label>
            <span className="field-label">{repeats ? t("Première échéance") : t("Date")}</span>
            <input
              type="date"
              required
              disabled={isExistingRule}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field"
            />
          </label>
        </div>
        {recurrence === "optional" && (
          <label className="flex min-h-11 items-center gap-sm text-sm">
            <input
              type="checkbox"
              checked={repeats}
              onChange={(e) => setRepeats(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            {t("Transaction récurrente")}
          </label>
        )}
        {repeats && (
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
            <label>
              <span className="field-label">{t("Fréquence")}</span>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="field"
              >
                {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">{t("Date de fin (optionnel)")}</span>
              <input
                type="date"
                min={date}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="field"
              />
            </label>
          </div>
        )}
        {repeats && !isExistingRule && date && date < isoDay() && (
          <p role="status" className="text-sm text-slate-blue">
            {t(
              "Toutes les échéances depuis cette date seront enregistrées. Si elles le sont déjà, indiquez la prochaine."
            )}
          </p>
        )}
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
            {t("Enregistrer")} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="hidden flex-col items-center rounded-card bg-champagne-soft px-lg pt-3xl text-center md:flex"
      >
        <PreviewIcon size={56} strokeWidth={1.5} className="text-champagne-dark" />
        <p className="mt-xl w-full truncate font-semibold">
          {note.trim() || CATEGORY_LABELS[category]}
        </p>
        <p className="mt-xs text-sm">
          {t("Catégorie : {name}", { name: CATEGORY_LABELS[category] })}
        </p>
      </div>
    </form>
  );
}
