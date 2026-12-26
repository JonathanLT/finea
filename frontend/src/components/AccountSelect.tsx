import { accountName, accountOptions, type AccountId } from "../services/accountsApi.js";

interface Props {
  label: string;
  value: AccountId;
  /** A savings account only takes transfers. */
  withSavings?: boolean;
  onChange: (id: AccountId) => void;
}

export default function AccountSelect({ label, value, withSavings = false, onChange }: Props) {
  return (
    <label>
      <span className="field-label">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="field"
      >
        {accountOptions(value, withSavings).map((id) => (
          <option key={id} value={id ?? ""}>
            {accountName(id)}
          </option>
        ))}
      </select>
    </label>
  );
}
