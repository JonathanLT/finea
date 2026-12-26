import { useState } from "react";
import { Download } from "lucide-react";
import { errorMessage } from "../services/apiClient.js";
import { exportsApi, type ExportKind } from "../services/exportsApi.js";
import { t } from "../lib/i18n.js";

export default function DataExport({ foyerId }: { foyerId: string }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [error, setError] = useState<string | null>(null);

  function download(kind: ExportKind, period?: { dateFrom: string; dateTo: string }) {
    setError(null);
    exportsApi.download(foyerId, kind, period).catch((err) => setError(errorMessage(err)));
  }

  return (
    <>
      <p className="text-sm text-slate-blue">
        {t(
          "Récupérez vos données dans des fichiers CSV, à ouvrir avec Excel, Numbers ou Google Sheets. Sans dates, toutes les transactions sont incluses."
        )}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          download("transactions", { dateFrom, dateTo });
        }}
        className="my-lg flex flex-wrap items-end gap-md"
      >
        <label className="min-w-32 max-w-44 flex-1">
          <span className="field-label">{t("Du")}</span>
          <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(e) => setDateFrom(e.target.value)}
            className="field"
          />
        </label>
        <label className="min-w-32 max-w-44 flex-1">
          <span className="field-label">{t("Au")}</span>
          <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(e) => setDateTo(e.target.value)}
            className="field"
          />
        </label>
        <button type="submit" className="btn btn-primary">
          <Download size={18} aria-hidden="true" /> {t("Transactions")}
        </button>
      </form>
      <div className="flex flex-wrap gap-md">
        <button
          type="button"
          onClick={() => download("recurring-rules")}
          className="btn btn-secondary"
        >
          <Download size={18} aria-hidden="true" /> {t("Récurrences")}
        </button>
        <button
          type="button"
          onClick={() => download("savings-goals")}
          className="btn btn-secondary"
        >
          <Download size={18} aria-hidden="true" /> {t("Épargne")}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}
    </>
  );
}
