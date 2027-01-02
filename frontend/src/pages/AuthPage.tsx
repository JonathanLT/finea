import { useLocation, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell.js";
import GoogleSignInButton from "../components/GoogleSignInButton.js";
import { t } from "../lib/i18n.js";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const error = searchParams.get("error");
  const { state } = useLocation();

  return (
    <AuthShell>
      <h1 className="text-3xl font-semibold">{t("Bienvenue !")}</h1>
      <p className="mt-sm text-slate-blue">{t("Connectez-vous à votre espace")}</p>
      {state?.accountDeleted && (
        <p role="status" className="mt-md text-sm text-positive-text">
          {t("Votre compte est supprimé.")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error === "invitation_only"
            ? t(
                "Finéa est accessible sur invitation. Si vous en avez reçu une, ouvrez le lien de l'e-mail."
              )
            : t("La connexion avec Google a échoué. Réessayez.")}
        </p>
      )}
      <div className="mt-xl">
        <GoogleSignInButton />
      </div>
    </AuthShell>
  );
}
