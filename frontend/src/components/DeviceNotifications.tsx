import { useEffect, useState } from "react";
import { errorMessage } from "../services/apiClient.js";
import { pushApi, type PushStatus } from "../services/pushApi.js";
import { t } from "../lib/i18n.js";
import { toast } from "./Toaster.js";

/** Notifications on the device in use, for what the member chose to be emailed about (038). */
export default function DeviceNotifications() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const refresh = () => pushApi.status().then(setStatus, () => undefined);
  useEffect(() => void refresh(), []);

  if (!status?.publicKey) return null;
  const { publicKey, supported, on } = status;
  const refusal = !supported
    ? t(
        "Ce navigateur ne reçoit pas de notifications. Sur iPhone et iPad, ajoutez d'abord Finéa à l'écran d'accueil."
      )
    : Notification.permission === "denied"
      ? t(
          "Les notifications de Finéa sont bloquées dans les réglages de ce navigateur. Autorisez-les, puis rechargez la page."
        )
      : null;

  async function choose(wanted: boolean) {
    setError(null);
    setPending(true);
    try {
      await (wanted ? pushApi.turnOn(publicKey!) : pushApi.turnOff());
      toast(t("Préférence enregistrée"));
    } catch (err) {
      setError(
        err instanceof DOMException
          ? t("Ce navigateur n'a pas pu activer les notifications.")
          : errorMessage(err)
      );
    } finally {
      await refresh();
      setPending(false);
    }
  }

  return (
    <div className="mb-lg border-t border-soft-gray pt-lg text-sm">
      <label className="flex items-start gap-md">
        <input
          type="checkbox"
          checked={on}
          disabled={pending || refusal !== null}
          onChange={(e) => void choose(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block font-medium">{t("Aussi sur cet appareil")}</span>
          <span className="text-slate-blue">
            {refusal ??
              t(
                "Une notification avec chaque e-mail coché ci-dessus. Elle ne montre aucun montant, même sur l'écran verrouillé."
              )}
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-md text-expense-text">
          {error}
        </p>
      )}
    </div>
  );
}
