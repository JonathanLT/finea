import { useState } from "react";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";

interface Field {
  name: string;
  label: string;
  type?: "text" | "email";
  initial?: string;
}

interface Props {
  fields: Field[];
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  onCancel: () => void;
}

/** Short modal form made of required one-line fields (names, invitation email). */
export default function TextFieldsForm({ fields, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.name, f.initial ?? ""]))
  );
  const { error, pending, handleSubmit } = useSubmit(() => onSubmit(values));

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      {fields.map((f) => (
        <label key={f.name}>
          <span className="field-label">{f.label}</span>
          <input
            type={f.type ?? "text"}
            required
            maxLength={f.type === "email" ? undefined : 100}
            value={values[f.name]}
            onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
            className="field"
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
      <div className="mt-sm flex justify-between gap-sm">
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          {t("Annuler")}
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
