import type { ImportPreview } from "../services/importsApi.js";
import { FREQUENCY_LABELS } from "../services/recurringRulesApi.js";
import { CATEGORY_LABELS, type TransactionCategory } from "../services/transactionsApi.js";
import { formatCents } from "../lib/currency.js";
import { t } from "../lib/i18n.js";
import MissingOccurrences from "./MissingOccurrences.js";
import StatementLabels from "./StatementLabels.js";

interface Props {
  preview: ImportPreview;
  categories: Record<string, TransactionCategory>;
  onChooseCategory: (key: string, category: TransactionCategory) => void;
  declinedRecurringGroupKeys: string[];
  onToggleRecurringGroup: (key: string) => void;
}

/** Counts plus every problem/duplicate row, each labeled with text — never color alone (Constitution IV). */
export default function ImportPreviewSummary({
  preview,
  categories,
  onChooseCategory,
  declinedRecurringGroupKeys,
  onToggleRecurringGroup
}: Props) {
  return (
    <div className="card p-xl">
      <dl className="grid grid-cols-3 items-end gap-sm text-center sm:gap-lg">
        <div>
          <dt className="text-sm text-slate-blue">{t("Lignes au total")}</dt>
          <dd className="text-2xl font-semibold">{preview.totalRows}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-blue">{t("Seront importées")}</dt>
          <dd className="text-2xl font-semibold text-positive-text">{preview.importCount}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-blue">{t("Ignorées")}</dt>
          <dd className="text-2xl font-semibold text-expense-text">
            {preview.duplicates.length + preview.problems.length}
          </dd>
        </div>
      </dl>

      <StatementLabels
        labels={preview.labels}
        categories={categories}
        onChange={onChooseCategory}
      />

      <MissingOccurrences occurrences={preview.missingOccurrences} />

      {preview.duplicates.length > 0 && (
        <div className="mt-lg">
          <h2 className="font-semibold">{t("Doublons détectés")}</h2>
          <ul
            tabIndex={0}
            aria-label={t("Doublons détectés")}
            className="mt-xs max-h-72 divide-y divide-line overflow-y-auto text-sm text-slate-blue [overflow-wrap:anywhere]"
          >
            {preview.duplicates.map((d) => (
              <li key={d.rowNumber} className="py-sm">
                {t("Ligne {row} : {reason}", { row: d.rowNumber, reason: d.reason })}
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview.recurringGroups.length > 0 && (
        <div className="mt-lg">
          <h2 className="font-semibold">{t("Dépenses ou revenus récurrents détectés")}</h2>
          <ul className="mt-xs">
            {preview.recurringGroups.map((group) => {
              const declined = declinedRecurringGroupKeys.includes(group.key);
              return (
                <li key={group.key} className="flex items-center gap-sm py-xs text-sm">
                  <label className="flex items-center gap-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-primary"
                      checked={!declined}
                      onChange={() => onToggleRecurringGroup(group.key)}
                    />
                    <span>
                      <strong className="block font-medium">
                        {group.note || CATEGORY_LABELS[group.category as TransactionCategory]},{" "}
                        {formatCents(group.amountCents)}
                      </strong>
                      <span className="text-slate-blue">
                        {FREQUENCY_LABELS[group.frequency]},{" "}
                        {t("{count} occurrence|{count} occurrences", {
                          count: group.rowNumbers.length
                        })}
                        .{" "}
                        {declined
                          ? t("Sera importée en lignes séparées.")
                          : t("Deviendra une récurrence.")}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {preview.goalMappings.length > 0 && (
        <div className="mt-lg">
          <h2 className="font-semibold">{t("Épargne liée à un objectif")}</h2>
          <ul className="mt-xs text-sm text-slate-blue">
            {preview.goalMappings.map((mapping) => (
              <li key={mapping.goalName}>
                {t("{count} ligne pour « {goal} »|{count} lignes pour « {goal} »", {
                  count: mapping.rowNumbers.length,
                  goal: mapping.goalName
                })}{" "}
                ({mapping.existingGoalId ? t("objectif existant") : t("nouvel objectif")})
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview.problems.length > 0 && (
        <div className="mt-lg">
          <h2 className="font-semibold">{t("Lignes avec un problème")}</h2>
          <ul
            tabIndex={0}
            aria-label={t("Lignes avec un problème")}
            className="mt-xs max-h-72 divide-y divide-line overflow-y-auto text-sm text-slate-blue [overflow-wrap:anywhere]"
          >
            {preview.problems.map((p) => (
              <li key={p.rowNumber} className="py-sm">
                {t("Ligne {row} : {reason}", { row: p.rowNumber, reason: p.reason })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
