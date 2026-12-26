import { Download } from "lucide-react";
import { installPrompt } from "../lib/pwa.js";
import { useStore } from "../lib/store.js";
import { t } from "../lib/i18n.js";

export default function InstallApp() {
  const prompt = useStore(installPrompt);
  const installed = matchMedia("(display-mode: standalone)").matches;

  return (
    <div className="text-sm leading-relaxed text-slate-blue">
      <p>
        {t(
          "Installez Finéa pour l'ouvrir d'un geste depuis l'écran d'accueil. Sans connexion, vous pouvez relire les pages déjà ouvertes et saisir des transactions : elles partent dès le retour du réseau."
        )}
      </p>
      {installed ? (
        <p className="mt-md">{t("L'application est installée sur cet appareil.")}</p>
      ) : prompt ? (
        <button
          type="button"
          // The browser offers it only once: it sends a new event if the member declines.
          onClick={() => void prompt.prompt().finally(() => installPrompt.set(null))}
          className="btn btn-secondary mt-lg text-ink"
        >
          <Download size={18} aria-hidden="true" /> {t("Installer l'application")}
        </button>
      ) : (
        <ul className="mt-md list-disc pl-lg">
          <li>{t("Sur iPhone ou iPad : touchez Partager, puis « Sur l'écran d'accueil ».")}</li>
          <li>
            {t("Sur Android : ouvrez le menu du navigateur, puis « Installer l'application ».")}
          </li>
        </ul>
      )}
    </div>
  );
}
