import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { authApi, type AuthUser } from "../services/authApi.js";
import { invitationsApi, type InvitationPreview } from "../services/foyersApi.js";
import { errorMessage } from "../services/apiClient.js";
import { useSubmit } from "../lib/useSubmit.js";
import AuthShell from "../components/AuthShell.js";
import GoogleSignInButton from "../components/GoogleSignInButton.js";
import { t } from "../lib/i18n.js";

const ERROR_MESSAGES: Record<string, string> = {
  google_failed: t("La connexion avec Google a échoué. Réessayez."),
  invalid: t("Cette invitation n'est plus valable."),
  already_member: t("Vous faites déjà partie de ce foyer.")
};

export default function AcceptInvitation() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  /** Null when nobody is signed in; undefined until known. */
  const [me, setMe] = useState<AuthUser | null>();
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    invitationsApi
      .preview(token)
      .then(setPreview)
      .catch((err) => setLoadError(errorMessage(err)));
    authApi
      .me()
      .then(setMe)
      .catch(() => setMe(null));
  }, [token]);

  const { error, pending, handleSubmit } = useSubmit(async () => {
    if (!token) return;
    const foyer = await invitationsApi.accept(token);
    navigate(`/foyers/${foyer.id}/members`);
  });

  if (!preview) {
    return (
      <AuthShell>
        {loadError ? (
          <p role="alert" className="text-expense-text">
            {loadError}
          </p>
        ) : (
          <p className="text-slate-blue">{t("Vérification de l'invitation…")}</p>
        )}
      </AuthShell>
    );
  }

  // Such as the person who sent the invitation, on the computer they share.
  const otherAccount = me && me.email.toLowerCase() !== preview.invitedEmail.toLowerCase();
  const errorCode = searchParams.get("error");
  const errorText =
    errorCode === "email_mismatch"
      ? t("Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.", {
          email: preview.invitedEmail
        })
      : errorCode
        ? ERROR_MESSAGES[errorCode]
        : undefined;

  return (
    <AuthShell>
      <h1 className="[overflow-wrap:anywhere] text-3xl font-semibold">
        {t("Rejoindre le foyer « {name} »", { name: preview.foyerName })}
      </h1>
      <p className="mt-sm [overflow-wrap:anywhere] text-slate-blue">
        {t("Invitation pour {email}", { email: preview.invitedEmail })}
      </p>
      {errorText && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {errorText}
        </p>
      )}
      <div className="mt-xl flex flex-col gap-md">
        {me && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-md">
            {otherAccount && (
              <p className="[overflow-wrap:anywhere] text-sm">
                {t("Compte ouvert sur cet appareil : {email}", { email: me.email })}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-expense-text">
                {error}
              </p>
            )}
            <button type="submit" disabled={pending} className="btn btn-primary">
              {t("Rejoindre le foyer")}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        )}
        {(me === null || otherAccount) && (
          <GoogleSignInButton invitationToken={token} secondary={me !== null} />
        )}
      </div>
    </AuthShell>
  );
}
