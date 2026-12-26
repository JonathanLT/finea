import { ArrowRight } from "lucide-react";
import { t } from "../lib/i18n.js";

interface Props {
  invitationToken?: string;
  /** Someone is already signed in on this device: offers to be someone else. */
  secondary?: boolean;
}

/** A plain navigation link: the browser's own redirect to Google, not a script/SDK. */
export default function GoogleSignInButton({ invitationToken, secondary = false }: Props) {
  const href = invitationToken
    ? `/api/auth/google?invitation=${encodeURIComponent(invitationToken)}`
    : "/api/auth/google";

  return (
    <a href={href} className={`btn w-full ${secondary ? "btn-secondary" : "btn-primary"}`}>
      {secondary ? t("Utiliser un autre compte Google") : t("Se connecter avec Google")}
      <ArrowRight size={18} aria-hidden="true" />
    </a>
  );
}
