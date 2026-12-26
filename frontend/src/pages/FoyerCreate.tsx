import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { foyersApi } from "../services/foyersApi.js";
import { useSubmit } from "../lib/useSubmit.js";
import CurrencySelect from "../components/CurrencySelect.js";
import PageHeader from "../components/PageHeader.js";
import { t } from "../lib/i18n.js";

export default function FoyerCreate() {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const navigate = useNavigate();

  const { error, pending, handleSubmit } = useSubmit(async () => {
    const foyer = await foyersApi.create(name, currency);
    navigate(`/foyers/${foyer.id}/dashboard`);
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t("Créer un foyer")}
        subtitle={t("Vous en deviendrez automatiquement le premier membre et son administrateur.")}
      />
      <form onSubmit={handleSubmit} className="card flex flex-col gap-lg p-xl">
        <label>
          <span className="field-label">{t("Nom du foyer")}</span>
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("Ex. Dupont")}
            className="field"
          />
        </label>
        <CurrencySelect value={currency} onChange={setCurrency} />
        {error && (
          <p role="alert" className="text-sm text-expense-text">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary self-end">
          {t("Créer le foyer")}
        </button>
      </form>
    </div>
  );
}
