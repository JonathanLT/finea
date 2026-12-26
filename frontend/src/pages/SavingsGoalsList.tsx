import { useCallback, useEffect, useState } from "react";
import { PiggyBank, Plus } from "lucide-react";
import { savingsGoalsApi, type SavingsGoal } from "../services/savingsGoalsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { useFoyer } from "../components/AppLayout.js";
import EmptyState from "../components/EmptyState.js";
import Modal from "../components/Modal.js";
import PageHeader from "../components/PageHeader.js";
import SavingsGoalForm from "../components/SavingsGoalForm.js";
import SavingsGoalRow from "../components/SavingsGoalRow.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

export default function SavingsGoalsList() {
  const { foyer } = useFoyer();
  const [goals, setGoals] = useState<SavingsGoal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const reload = useCallback(() => savingsGoalsApi.list(foyer.id).then(setGoals), [foyer.id]);

  useEffect(() => {
    reload().catch((err) => setError(errorMessage(err)));
  }, [reload]);

  /** After a successful change: a failed refresh is reported on the page, not as a refusal. */
  function refresh(message: string) {
    toast(message);
    setError(null);
    return reload().catch((err) => setError(errorMessage(err)));
  }

  return (
    <>
      <PageHeader
        title={t("Objectifs d'épargne")}
        subtitle={t("Mettez de côté pour vos projets, à votre rythme.")}
      >
        <button type="button" onClick={() => setAdding(true)} className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {t("Nouvel objectif")}
        </button>
      </PageHeader>

      <Modal open={adding} title={t("Ajouter un objectif")} onClose={() => setAdding(false)}>
        <SavingsGoalForm
          onSubmit={async (input) => {
            await savingsGoalsApi.create(foyer.id, input);
            setAdding(false);
            refresh(t("Objectif enregistré"));
          }}
          onCancel={() => setAdding(false)}
        />
      </Modal>

      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}

      {!goals ? (
        !error && <p className="text-slate-blue">{t("Chargement des objectifs d'épargne…")}</p>
      ) : goals.length === 0 ? (
        <EmptyState
          Icon={PiggyBank}
          title={t("Aucun objectif d'épargne pour l'instant.")}
          hint={t(
            "Vacances, travaux, imprévus : fixez un montant à atteindre et suivez votre progression."
          )}
        />
      ) : (
        <>
          {!goals.some((g) => g.isDefault) && (
            <p role="status" className="mb-md text-sm text-slate-blue">
              {t(
                "Aucun objectif n'est désigné pour recevoir vos virements d'épargne automatiques. Choisissez-en un dans son menu d'actions."
              )}
            </p>
          )}
          <ul className="card divide-y divide-line">
            {goals.map((g) => (
              <SavingsGoalRow
                key={g.id}
                goal={g}
                onEdit={(id, changes, version) =>
                  savingsGoalsApi
                    .update(foyer.id, id, changes, version)
                    .then(() => refresh(t("Modifications enregistrées")))
                }
                onRecordEntry={(id, input, version) =>
                  savingsGoalsApi
                    .recordEntry(foyer.id, id, input, version)
                    .then(() =>
                      refresh(
                        input.type === "contribution"
                          ? t("Versement enregistré")
                          : t("Retrait enregistré")
                      )
                    )
                }
                onDelete={(id, version) =>
                  savingsGoalsApi
                    .remove(foyer.id, id, version)
                    .then(() => refresh(t("Objectif supprimé")))
                }
                onSetDefault={(id, isDefault, version) => {
                  setError(null);
                  savingsGoalsApi
                    .setDefault(foyer.id, id, isDefault, version)
                    .then(() => refresh(t("Modifications enregistrées")))
                    .catch((err) => setError(errorMessage(err)));
                }}
                onLoadEntries={(id) => savingsGoalsApi.listEntries(foyer.id, id)}
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
