import { displayName } from "../lib/people.js";
import { t } from "../lib/i18n.js";
import { useFoyer } from "./AppLayout.js";

interface Props {
  value: string | undefined;
  /** Empty for everyone. */
  onChange: (userId: string) => void;
  className?: string;
}

/** Narrows a page down to what one member recorded (035); nothing to choose for a single one. */
export default function MemberSelect({ value, onChange, className }: Props) {
  const { members } = useFoyer();
  if (members.length < 2) return null;
  return (
    <label className={className}>
      <span className="field-label">{t("Enregistré par")}</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="field">
        <option value="">{t("Tous les membres")}</option>
        {members.map((member) => (
          <option key={member.userId} value={member.userId}>
            {displayName(member)}
          </option>
        ))}
      </select>
    </label>
  );
}
