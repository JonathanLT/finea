import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { categoriesApi, type Category } from "../services/categoriesApi.js";
import type { TransactionType } from "../services/transactionsApi.js";
import { useSubmit } from "../lib/useSubmit.js";
import { t } from "../lib/i18n.js";
import { useFoyer } from "./AppLayout.js";
import CategoryIcon from "./CategoryIcon.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Modal from "./Modal.js";
import TextFieldsForm from "./TextFieldsForm.js";
import { toast } from "./Toaster.js";

const TYPES: { value: TransactionType; label: string }[] = [
  { value: "expense", label: t("Dépense") },
  { value: "income", label: t("Revenu") }
];

/** The foyer's own categories, next to those of the app (032). */
export default function CategorySettings() {
  const { foyer, reload } = useFoyer();
  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [renamed, setRenamed] = useState<Category | null>(null);
  const [deleted, setDeleted] = useState<Category | null>(null);
  const own = (foyer.categories ?? []).filter(({ archived }) => !archived);

  const { error, pending, handleSubmit } = useSubmit(() =>
    categoriesApi
      .create(foyer.id, name.trim(), type)
      .then(reload)
      .then(() => {
        setName("");
        toast(t("Catégorie ajoutée"));
      })
  );

  return (
    <>
      <p className="mb-lg text-sm text-slate-blue">
        {t(
          "Elles s'ajoutent à celles de Finéa, pour tous les membres : dans les transactions, les budgets et les analyses."
        )}
      </p>
      {own.length > 0 && (
        <ul className="mb-lg divide-y divide-line border-y border-line">
          {own.map((category) => (
            <li key={category.id} className="flex items-center gap-md py-sm">
              <CategoryIcon category={category.id} />
              <span className="min-w-0 flex-1">
                <span className="name block font-medium">{category.name}</span>
                <span className="block text-xs text-slate-blue">
                  {TYPES.find(({ value }) => value === category.type)!.label}
                </span>
              </span>
              <button
                type="button"
                aria-label={t("Renommer {name}", { name: category.name })}
                onClick={() => setRenamed(category)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:bg-soft-gray/60"
              >
                <Pencil size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("Supprimer {name}", { name: category.name })}
                onClick={() => setDeleted(category)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:bg-soft-gray/60"
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-md">
        <label className="min-w-0 flex-1 basis-48">
          <span className="field-label">{t("Nouvelle catégorie")}</span>
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field"
          />
        </label>
        <label>
          <span className="field-label">{t("Type")}</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
            className="field"
          >
            {TYPES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {t("Ajouter")}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}

      <Modal
        open={renamed !== null}
        title={t("Renommer la catégorie")}
        onClose={() => setRenamed(null)}
      >
        {renamed && (
          <TextFieldsForm
            fields={[{ name: "name", label: t("Nom"), initial: renamed.name }]}
            submitLabel={t("Enregistrer")}
            onSubmit={(values) =>
              categoriesApi
                .rename(foyer.id, renamed.id, values.name)
                .then(reload)
                .then(() => {
                  setRenamed(null);
                  toast(t("Catégorie renommée"));
                })
            }
            onCancel={() => setRenamed(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={deleted !== null}
        title={t("Supprimer la catégorie « {name} » ?", { name: deleted?.name ?? "" })}
        confirmLabel={t("Supprimer")}
        onConfirm={() =>
          categoriesApi
            .remove(foyer.id, deleted!.id)
            .then(reload)
            .then(() => toast(t("Catégorie supprimée")))
        }
        onClose={() => setDeleted(null)}
      >
        {t(
          "Elle ne sera plus proposée et son budget sera supprimé. Les transactions déjà classées la gardent : vos totaux ne changent pas."
        )}
      </ConfirmDialog>
    </>
  );
}
