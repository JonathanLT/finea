import { t } from "../lib/i18n.js";
/**
 * Role is always shown as a text label, never by color alone
 * (Constitution IV — accessibility).
 */
export default function RoleBadge({ role }: { role: "admin" | "member" }) {
  const isAdmin = role === "admin";
  return (
    <span
      className={`rounded-badge px-sm py-xs text-xs font-medium ${
        isAdmin ? "bg-tint-gold text-ink" : "bg-soft-gray text-slate-blue"
      }`}
    >
      {isAdmin ? t("Admin") : t("Membre")}
    </span>
  );
}
