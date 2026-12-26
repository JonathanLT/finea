import { Circle, CircleCheck } from "lucide-react";
import { t } from "../lib/i18n.js";

interface Props {
  verified: boolean;
  onToggle: () => void;
}

/**
 * Verified status is always shown as a text label with an icon, never by
 * color alone (Constitution IV — accessibility). A click changes it; the
 * `before:` box makes it tall enough for a finger.
 */
export default function VerifiedBadge({ verified, onToggle }: Props) {
  const Icon = verified ? CircleCheck : Circle;
  return (
    <button
      type="button"
      onClick={onToggle}
      title={verified ? t("Retirer la vérification") : t("Marquer comme vérifié")}
      className={`relative inline-flex items-center gap-xs whitespace-nowrap rounded-badge px-md py-xs text-xs font-medium before:absolute before:-inset-y-2.5 before:inset-x-0 hover:underline ${
        verified ? "bg-tint-green text-positive-text" : "bg-soft-gray/70 text-slate-blue"
      }`}
    >
      <Icon size={14} aria-hidden="true" />
      {verified ? t("Vérifié") : t("Non vérifié")}
    </button>
  );
}
