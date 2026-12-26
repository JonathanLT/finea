import type { LabelGroup } from "../services/importsApi.js";
import {
  CATEGORY_LABELS,
  categoryOptions,
  type TransactionCategory
} from "../services/transactionsApi.js";
import { formatMovement } from "../lib/movements.js";
import { t } from "../lib/i18n.js";
import CategoryIcon from "./CategoryIcon.js";

interface Props {
  labels: LabelGroup[];
  /** The member's choices, by key of a label. */
  categories: Record<string, TransactionCategory>;
  onChange: (key: string, category: TransactionCategory) => void;
}

/** A bank statement says what was paid, not what for: each label gets its category once (024). */
export default function StatementLabels({ labels, ...props }: Props) {
  const known = labels.filter((label) => label.known);
  const unknown = labels.filter((label) => !label.known);
  return (
    <>
      {unknown.length > 0 && (
        <section className="mt-xl">
          <h2 className="font-semibold">{t("Choisissez les catégories")}</h2>
          <p className="mt-xs text-sm text-slate-blue">
            {t(
              "Une fois par libellé : Finéa s'en souviendra au prochain relevé. Vous pourrez aussi les changer plus tard."
            )}
          </p>
          <LabelList labels={unknown} {...props} />
        </section>
      )}
      {known.length > 0 && (
        <details className="mt-xl">
          <summary className="cursor-pointer py-sm font-semibold">
            {t("{count} libellé déjà classé|{count} libellés déjà classés", {
              count: known.length
            })}
          </summary>
          <LabelList labels={known} {...props} />
        </details>
      )}
    </>
  );
}

function LabelList({ labels, categories, onChange }: Props) {
  return (
    <ul className="mt-sm divide-y divide-line border-y border-line">
      {labels.map(({ key, label, type, category, count, amountCents }) => {
        const name = label || t("Sans libellé");
        const chosen = categories[key] ?? category;
        return (
          <li key={key} className="flex flex-wrap items-center gap-md py-md sm:flex-nowrap">
            <CategoryIcon category={chosen} />
            <div className="min-w-0 flex-1">
              <p className="name text-sm font-medium">{name}</p>
              <p className="text-xs text-slate-blue">
                {t("{count} ligne|{count} lignes", { count })} •{" "}
                <span className="whitespace-nowrap tabular-nums">
                  {formatMovement({ type, amountCents })}
                </span>
              </p>
            </div>
            <select
              aria-label={t("Catégorie de « {name} »", { name })}
              value={chosen}
              onChange={(e) => onChange(key, e.target.value as TransactionCategory)}
              className="field sm:w-48"
            >
              {categoryOptions(type, chosen).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </li>
        );
      })}
    </ul>
  );
}
