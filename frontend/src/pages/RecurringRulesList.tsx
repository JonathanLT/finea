import { useCallback, useEffect, useState } from "react";
import { Calendar, Plus } from "lucide-react";
import {
  FREQUENCY_LABELS,
  recurringRulesApi,
  type RecurringRule,
  type RecurringRuleSuggestion
} from "../services/recurringRulesApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { formatSignedCents } from "../lib/currency.js";
import { formatDate } from "../lib/dates.js";
import { monthlyAverages } from "../lib/insights.js";
import { formatMovement } from "../lib/movements.js";
import { useFoyer } from "../components/AppLayout.js";
import CategoryIcon from "../components/CategoryIcon.js";
import EmptyState from "../components/EmptyState.js";
import Modal from "../components/Modal.js";
import PageHeader from "../components/PageHeader.js";
import RecurringRuleRow from "../components/RecurringRuleRow.js";
import TransactionForm from "../components/TransactionForm.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

export default function RecurringRulesList() {
  const { foyer } = useFoyer();
  const [rules, setRules] = useState<RecurringRule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<RecurringRuleSuggestion[]>([]);
  /** What the form starts from, while it is open. */
  const [adding, setAdding] = useState<{ suggestion?: RecurringRuleSuggestion } | null>(null);

  const reload = useCallback(
    () =>
      Promise.all([
        recurringRulesApi.list(foyer.id).then(setRules),
        // Only an aid: the page does without it.
        recurringRulesApi.suggestions(foyer.id).then(setSuggestions, () => undefined)
      ]),
    [foyer.id]
  );

  useEffect(() => {
    reload().catch((err) => setError(errorMessage(err)));
  }, [reload]);

  /** After a successful change: a failed refresh is reported on the page, not as a refusal. */
  function refresh(message: string) {
    toast(message);
    setError(null);
    return reload().catch((err) => setError(errorMessage(err)));
  }

  /** From the menu of a rule, which has no form to show a refusal in. */
  function change(request: Promise<unknown>, message: string) {
    setError(null);
    request.then(() => refresh(message)).catch((err) => setError(errorMessage(err)));
  }

  const { incomeCents, expenseCents } = monthlyAverages(rules ?? []);
  const averages = [
    { label: t("Revenus"), amountCents: incomeCents },
    { label: t("Dépenses"), amountCents: -expenseCents },
    { label: t("Reste"), amountCents: incomeCents - expenseCents }
  ];

  return (
    <>
      <PageHeader
        title={t("Mes transactions récurrentes")}
        subtitle={t("Ne ratez plus aucune dépense ou recette régulière.")}
      >
        <button type="button" onClick={() => setAdding({})} className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {t("Nouvelle récurrence")}
        </button>
      </PageHeader>

      <Modal
        open={adding !== null}
        title={t("Ajouter une récurrence")}
        onClose={() => setAdding(null)}
        wide
      >
        <TransactionForm
          initial={
            adding?.suggestion && { ...adding.suggestion, date: adding.suggestion.startDate }
          }
          recurrence="always"
          onSubmit={async ({ date, ...input }, recurrence) => {
            await recurringRulesApi.create(foyer.id, { ...input, ...recurrence!, startDate: date });
            setAdding(null);
            refresh(t("Récurrence enregistrée"));
          }}
          onCancel={() => setAdding(null)}
        />
      </Modal>

      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}

      {!rules ? (
        !error && <p className="text-slate-blue">{t("Chargement des transactions récurrentes…")}</p>
      ) : rules.length === 0 ? (
        <EmptyState
          Icon={Calendar}
          title={t("Aucune transaction récurrente pour l'instant.")}
          hint={t(
            "Salaires, loyer, abonnements : définissez-les une fois, Finéa les enregistre ensuite à chaque échéance."
          )}
        />
      ) : (
        <>
          <section aria-labelledby="averages" className="card mb-lg p-lg">
            <h2 id="averages" className="text-sm font-semibold">
              {t("En moyenne chaque mois")}
            </h2>
            <dl className="mt-sm grid grid-cols-1 gap-sm sm:grid-cols-3">
              {averages.map(({ label, amountCents }) => (
                <div key={label} className="flex items-baseline justify-between sm:block">
                  <dt className="text-sm text-slate-blue">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {formatSignedCents(amountCents)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <ul className="card divide-y divide-line">
            {rules.map((r) => (
              <RecurringRuleRow
                key={r.id}
                rule={r}
                onEdit={(id, changes, version) =>
                  recurringRulesApi
                    .update(foyer.id, id, changes, version)
                    .then(() => refresh(t("Modifications enregistrées")))
                }
                onToggleActive={(id, active, version) =>
                  change(
                    recurringRulesApi.setActive(foyer.id, id, active, version),
                    active ? t("Récurrence réactivée") : t("Récurrence désactivée")
                  )
                }
                onSkip={(id, date, version) =>
                  change(
                    recurringRulesApi.skip(foyer.id, id, date, version),
                    t("Échéance du {date} sautée", { date: formatDate(date) })
                  )
                }
                onRestoreSkipped={(id, version) =>
                  change(
                    recurringRulesApi.restoreSkipped(foyer.id, id, version),
                    t("Échéances rétablies")
                  )
                }
                onDelete={(id, version) =>
                  recurringRulesApi
                    .remove(foyer.id, id, version)
                    .then(() => refresh(t("Récurrence supprimée")))
                }
              />
            ))}
          </ul>
        </>
      )}

      {suggestions.length > 0 && (
        <section aria-labelledby="suggestions" className="card mt-lg">
          <div className="p-lg pb-sm">
            <h2 id="suggestions" className="font-semibold">
              {t("Récurrences suggérées")}
            </h2>
            <p className="mt-xs text-sm text-slate-blue">
              {t(
                "Ces transactions reviennent régulièrement. En récurrence, Finéa les enregistrera pour vous."
              )}
            </p>
          </div>
          <ul className="divide-y divide-line">
            {suggestions.map((suggestion) => {
              const { type, category, amountCents, frequency, note, count } = suggestion;
              const title = note || CATEGORY_LABELS[category];
              return (
                <li
                  key={`${type} ${title} ${amountCents} ${frequency}`}
                  className="row flex flex-wrap items-center gap-md px-lg py-lg"
                >
                  <CategoryIcon category={category} />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="name font-medium">{title}</p>
                    <p className="text-sm text-slate-blue">
                      {FREQUENCY_LABELS[frequency]} •{" "}
                      <span className="whitespace-nowrap tabular-nums">
                        {formatMovement(suggestion)}
                      </span>{" "}
                      • {t("{count} occurrence|{count} occurrences", { count })}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={t("Créer la récurrence « {name} »", { name: title })}
                    onClick={() => setAdding({ suggestion })}
                    className="btn btn-secondary ml-auto"
                  >
                    {t("Créer la récurrence")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
