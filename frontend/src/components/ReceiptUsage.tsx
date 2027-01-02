import { useEffect, useState } from "react";
import { receiptsApi } from "../services/receiptsApi.js";
import { locale, t } from "../lib/i18n.js";

const MB = 1024 * 1024;
const megabytes = (bytes: number) =>
  (bytes / MB).toLocaleString(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 1
  });

/** The room taken by the household's receipts (045 FR-012). */
export default function ReceiptUsage({ foyerId }: { foyerId: string }) {
  const [usage, setUsage] = useState<{ usedBytes: number; limitBytes: number }>();

  useEffect(() => {
    receiptsApi
      .usage(foyerId)
      .then(setUsage)
      // Only information: the rest of the settings does not depend on it.
      .catch(() => setUsage(undefined));
  }, [foyerId]);

  if (!usage) return null;
  return (
    <div className="mt-lg text-sm text-slate-blue">
      <p>
        {t("Justificatifs : {used} sur {limit}.", {
          used: megabytes(usage.usedBytes),
          limit: megabytes(usage.limitBytes)
        })}
      </p>
      {usage.usedBytes >= 0.8 * usage.limitBytes && (
        <p className="mt-xs font-medium text-expense-text">
          {t(
            "Il reste peu de place. Supprimez d'anciens justificatifs pour pouvoir en joindre d'autres."
          )}
        </p>
      )}
    </div>
  );
}
