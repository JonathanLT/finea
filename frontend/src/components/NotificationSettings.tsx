import { useState } from "react";
import { authApi } from "../services/authApi.js";
import { errorMessage } from "../services/apiClient.js";
import { t } from "../lib/i18n.js";
import { useSubmit } from "../lib/useSubmit.js";
import { useFoyer } from "./AppLayout.js";
import DeviceNotifications from "./DeviceNotifications.js";
import { toast } from "./Toaster.js";

const CHOICES = [
  {
    key: "notifyAlerts",
    label: t("Les alertes"),
    detail: t(
      "Quand un budget est presque atteint ou dépassé, ou que le solde risque de passer sous zéro."
    )
  },
  {
    key: "notifyUpcoming",
    label: t("Les échéances de la semaine"),
    detail: t("En début de semaine, les mouvements récurrents des 7 jours à venir.")
  },
  {
    key: "notifyMonthly",
    label: t("Le bilan du mois"),
    detail: t("En début de mois, les revenus, les dépenses et le solde du mois précédent.")
  }
] as const;

export default function NotificationSettings() {
  const { me, reload } = useFoyer();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function choose(key: (typeof CHOICES)[number]["key"], wanted: boolean) {
    setError(null);
    setPending(true);
    try {
      await authApi.updateMe({ [key]: wanted });
      await reload();
      toast(t("Préférence enregistrée"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  const test = useSubmit(() =>
    authApi
      .sendTestEmail()
      .then(() => toast(t("E-mail de test envoyé à {email}", { email: me.email })))
  );
  const refusal = error ?? test.error;

  return (
    <>
      <p className="text-sm text-slate-blue">
        {t("Finéa vous écrit à {email}, seulement pour ce que vous cochez ici.", {
          email: me.email
        })}
      </p>
      <ul className="my-lg flex flex-col gap-lg">
        {CHOICES.map(({ key, label, detail }) => (
          <li key={key}>
            <label className="flex items-start gap-md text-sm">
              <input
                type="checkbox"
                checked={me[key]}
                disabled={pending}
                onChange={(e) => void choose(key, e.target.checked)}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="text-slate-blue">{detail}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <DeviceNotifications />
      {refusal && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {refusal}
        </p>
      )}
      <form onSubmit={test.handleSubmit}>
        <button type="submit" disabled={test.pending} className="btn btn-secondary">
          {t("M'envoyer un e-mail de test")}
        </button>
      </form>
    </>
  );
}
