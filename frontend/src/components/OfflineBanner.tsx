import { useEffect } from "react";
import { CloudOff } from "lucide-react";
import { authApi } from "../services/authApi.js";
import { pendingTransactions, sendPending } from "../services/pendingTransactions.js";
import { offline } from "../lib/pwa.js";
import { useStore } from "../lib/store.js";
import { toast } from "./Toaster.js";
import { t } from "../lib/i18n.js";

const RETRY_MS = 8000;

/** Says when the data shown may be out of date, and sends the entries made offline. */
export default function OfflineBanner({ userId }: { userId: string }) {
  const isOffline = useStore(offline);
  const waiting = useStore(pendingTransactions).filter(
    (entry) => entry.userId === userId && !entry.error
  ).length;

  useEffect(() => {
    async function retry() {
      if (document.hidden) return;
      // Any request reaching the server ends the offline state.
      if (offline.get()) await authApi.me();
      const count = await sendPending(userId);
      if (count > 0) {
        toast(t("{count} transaction envoyée|{count} transactions envoyées", { count }));
      }
    }
    const quietly = () => void retry().catch(() => undefined);

    quietly();
    window.addEventListener("online", quietly);
    const timer = isOffline || waiting > 0 ? setInterval(quietly, RETRY_MS) : undefined;
    return () => {
      window.removeEventListener("online", quietly);
      clearInterval(timer);
    };
  }, [isOffline, waiting, userId]);

  return (
    <div role="status">
      {isOffline && (
        <p className="mb-xl flex items-center gap-md rounded-card bg-champagne-soft px-lg py-md text-sm">
          <CloudOff size={20} aria-hidden="true" className="shrink-0 text-champagne-dark" />
          <span>
            <strong className="font-semibold">{t("Vous êtes hors connexion.")}</strong>{" "}
            {t("Les données affichées sont celles de votre dernière visite.")}{" "}
            {waiting > 0 &&
              t(
                "{count} transaction en attente d'envoi.|{count} transactions en attente d'envoi.",
                {
                  count: waiting
                }
              )}
          </span>
        </p>
      )}
    </div>
  );
}
