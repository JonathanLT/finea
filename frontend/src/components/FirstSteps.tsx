import { Link } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { useFoyer } from "./AppLayout.js";
import HouseIllustration from "./HouseIllustration.js";
import { t } from "../lib/i18n.js";

/** Guides a household that has recorded next to nothing yet. */
export default function FirstSteps({ onSetBalance }: { onSetBalance: () => void }) {
  const { foyer } = useFoyer();

  const isAdmin = foyer.myRole === "admin";

  const steps = [
    // Before the balance, which past transactions would change.
    ...(isAdmin
      ? [
          {
            title: t("Importez le relevé de votre banque"),
            hint: t("Ou les comptes que vous teniez ailleurs, depuis un fichier CSV."),
            action: <StepLink to="import" label={t("Importer des données")} />
          }
        ]
      : []),
    {
      title: t("Indiquez votre solde actuel"),
      hint: t("Ce qu'il y a sur votre compte aujourd'hui, d'après votre banque."),
      action:
        foyer.openingBalanceCents !== 0 ? (
          <span className="flex min-h-11 items-center gap-sm text-sm text-positive-text">
            <CircleCheck size={20} aria-hidden="true" /> {t("C'est fait")}
          </span>
        ) : (
          <button type="button" onClick={onSetBalance} className="btn btn-primary">
            {t("Indiquer mon solde")}
          </button>
        )
    },
    {
      title: t("Ajoutez vos récurrences"),
      hint: t(
        "Salaires, loyer, abonnements : définissez-les une fois, Finéa les enregistre ensuite à chaque échéance."
      ),
      action: <StepLink to="recurring-rules" label={t("Voir les récurrences")} />
    },
    ...(isAdmin
      ? [
          {
            title: t("Invitez les membres de votre foyer"),
            hint: t("Chacun suit le même budget, depuis son propre appareil."),
            action: <StepLink to="members" label={t("Voir les membres")} />
          }
        ]
      : [])
  ];

  return (
    <section
      aria-labelledby="first-steps"
      className="card mb-lg grid grid-cols-1 gap-xl p-xl xl:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div>
        <h2 id="first-steps" className="text-lg font-semibold">
          {t("Pour bien démarrer")}
        </h2>
        <ol className="mt-sm divide-y divide-line">
          {steps.map(({ title, hint, action }, index) => (
            <li key={title} className="flex flex-wrap items-center gap-md py-md sm:flex-nowrap">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint-blue text-sm font-semibold"
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 basis-56">
                <span className="block text-sm font-medium">{title}</span>
                <span className="block text-xs text-slate-blue">{hint}</span>
              </span>
              <span className="ml-3xl sm:ml-0">{action}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="hidden items-end rounded-card bg-champagne-soft p-lg xl:flex">
        <HouseIllustration className="w-full text-champagne-dark" />
      </div>
    </section>
  );
}

function StepLink({ to, label }: { to: string; label: string }) {
  const { foyer } = useFoyer();
  return (
    <Link
      to={`/foyers/${foyer.id}/${to}`}
      className="btn btn-secondary whitespace-normal sm:whitespace-nowrap"
    >
      {label}
    </Link>
  );
}
