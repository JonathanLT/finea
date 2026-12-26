import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Upload } from "lucide-react";
import {
  importsApi,
  type ImportBatch,
  type ImportBatchDetail,
  type ImportPreview
} from "../services/importsApi.js";
import { errorMessage } from "../services/apiClient.js";
import { accountName, hasAccounts, type AccountId } from "../services/accountsApi.js";
import { dashboardApi, type AccountBalance } from "../services/dashboardApi.js";
import { exportsApi } from "../services/exportsApi.js";
import { sentTransactions } from "../services/pendingTransactions.js";
import {
  sortingCategories,
  CATEGORY_LABELS,
  type TransactionCategory
} from "../services/transactionsApi.js";
import { formatCents } from "../lib/currency.js";
import { readText } from "../lib/readText.js";
import { useStore } from "../lib/store.js";
import AccountSelect from "../components/AccountSelect.js";
import { useFoyer } from "../components/AppLayout.js";
import BalanceDialog from "../components/BalanceDialog.js";
import ConfirmDialog from "../components/ConfirmDialog.js";
import PageHeader from "../components/PageHeader.js";
import ImportPreviewSummary from "../components/ImportPreviewSummary.js";
import ImportBatchRow from "../components/ImportBatchRow.js";
import MissingOccurrences from "../components/MissingOccurrences.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

/** Called on each display: the foyer's own categories are part of them. */
const columns = () => [
  { name: t("Date"), detail: t("31/12/2026 ou 2026-12-31.") },
  { name: t("Type"), detail: t("Dépense ou Revenu.") },
  {
    name: t("Catégorie"),
    detail: `${sortingCategories()
      .map((category) => CATEGORY_LABELS[category])
      .join(", ")}.`
  },
  { name: t("Montant"), detail: t("Toujours positif, comme 1234,50.") },
  { name: t("Libellé"), detail: t("Facultatif.") },
  {
    name: t("Objectif d'épargne"),
    detail: t("Facultatif : le nom d'un objectif, pour une dépense de la catégorie Épargne.")
  }
];

export default function ImportData() {
  const { foyer } = useFoyer();
  const isAdmin = foyer.myRole === "admin";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<
    | (ImportBatchDetail & Pick<ImportPreview, "missingOccurrences"> & { verifiedCount: number })
    | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pastImports, setPastImports] = useState<ImportBatch[]>([]);
  const [undoTarget, setUndoTarget] = useState<ImportBatchDetail | null>(null);
  const [declinedRecurringGroupKeys, setDeclinedRecurringGroupKeys] = useState<string[]>([]);
  const [categories, setCategories] = useState<Record<string, TransactionCategory>>({});
  const [verify, setVerify] = useState(true);
  const [accountId, setAccountId] = useState<AccountId>(null);
  const [balance, setBalance] = useState<AccountBalance | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const sent = useStore(sentTransactions);

  // What was imported may already have been counted in the balance that a member gave.
  useEffect(() => {
    setBalance(null);
    if (!result) return;
    let stale = false;
    dashboardApi
      .get(foyer.id)
      .then(
        ({ accounts, currentBalanceCents }) =>
          !stale &&
          setBalance(
            accounts?.find(({ id }) => id === accountId) ?? {
              id: null,
              balanceCents: currentBalanceCents
            }
          )
      )
      .catch(() => {});
    return () => {
      stale = true;
    };
    // The account of the last import, whatever is chosen next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foyer.id, result, sent]);

  function loadPastImports() {
    importsApi
      .list(foyer.id)
      .then(setPastImports)
      .catch(() => {});
  }

  useEffect(loadPastImports, [foyer.id]);

  async function handleUndoClick(batch: ImportBatch) {
    setError(null);
    try {
      setUndoTarget(await importsApi.get(foyer.id, batch.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function reset() {
    setCsv(null);
    setFileName(null);
    setPreview(null);
    setResult(null);
    setDeclinedRecurringGroupKeys([]);
    setCategories({});
    loadPastImports();
  }

  async function handleFileSelected(file: File) {
    setError(null);
    setResult(null);
    setPreview(null);
    setFileName(file.name);
    setDeclinedRecurringGroupKeys([]);
    setCategories({});
    setBusy(true);
    try {
      const content = await readText(file);
      setCsv(content);
      const p = await importsApi.preview(foyer.id, file.name, content, accountId);
      setPreview(p);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!csv || !fileName || !preview) return;
    setError(null);
    setBusy(true);
    try {
      const batch = await importsApi.confirm(foyer.id, fileName, csv, {
        accountId,
        declinedRecurringGroupKeys,
        categories,
        verify
      });
      setResult({
        ...batch,
        missingOccurrences: preview.missingOccurrences,
        verifiedCount: verify ? preview.verifiableCount : 0
      });
      setPreview(null);
      setCsv(null);
      loadPastImports();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Next to the button that caused it: the page is long.
  const alert = error && (
    <p role="alert" className="mt-md text-sm text-expense-text">
      {error}
    </p>
  );

  return (
    <>
      <PageHeader
        title={t("Importer des données")}
        subtitle={t("Ajoutez vos transactions depuis le relevé de votre banque.")}
      />

      {!isAdmin && (
        <p role="status" className="card p-2xl text-center text-sm text-slate-blue">
          {t("Seul un administrateur peut importer des données.")}
        </p>
      )}

      {isAdmin && !preview && !result && (
        <section className="card p-xl">
          <h2 className="text-lg font-semibold">{t("Relevé de votre banque")}</h2>
          <p className="mt-xs max-w-2xl text-sm text-slate-blue">
            {t(
              "Téléchargez-le au format CSV ou OFX sur le site de votre banque, puis choisissez-le ici sans le modifier. Vous vérifierez tout avant l'enregistrement."
            )}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,.ofx,text/csv,text/tab-separated-values,text/plain,application/x-ofx"
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileSelected(file);
              e.target.value = "";
            }}
          />
          {hasAccounts() && (
            <div className="mt-lg max-w-sm">
              <AccountSelect
                label={t("Ce relevé est celui du compte")}
                value={accountId}
                onChange={setAccountId}
              />
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary mt-lg"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={18} aria-hidden="true" /> {t("Choisir un fichier")}
          </button>
          {fileName && <p className="name mt-md text-sm text-slate-blue">{fileName}</p>}
          {alert}

          <h2 className="mt-2xl text-lg font-semibold">{t("Fichier préparé par vos soins")}</h2>
          <p className="mt-xs max-w-2xl text-sm text-slate-blue">
            {t("La première ligne nomme les colonnes, dans l'ordre que vous voulez.")}
          </p>
          <dl className="my-lg grid gap-x-xl gap-y-sm text-sm sm:grid-cols-[auto_1fr]">
            {columns().map(({ name, detail }) => (
              <div key={name} className="contents">
                <dt className="font-medium">{name}</dt>
                <dd className="mb-sm text-slate-blue sm:mb-0">{detail}</dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              exportsApi.download(foyer.id, "template").catch((err) => setError(errorMessage(err)))
            }
          >
            <Download size={18} aria-hidden="true" /> {t("Télécharger un modèle")}
          </button>
        </section>
      )}

      {preview && (
        <>
          {hasAccounts() && (
            <p className="mb-md text-sm font-medium">
              {t("Compte : {name}", { name: accountName(accountId) })}
            </p>
          )}
          <ImportPreviewSummary
            preview={preview}
            categories={categories}
            onChooseCategory={(key, category) =>
              setCategories((chosen) => ({ ...chosen, [key]: category }))
            }
            declinedRecurringGroupKeys={declinedRecurringGroupKeys}
            onToggleRecurringGroup={(key) =>
              setDeclinedRecurringGroupKeys((keys) =>
                keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]
              )
            }
          />
          {preview.verifiableCount > 0 && (
            <label className="mt-lg flex items-center gap-sm text-sm">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-primary"
                checked={verify}
                onChange={(e) => setVerify(e.target.checked)}
              />
              <span>
                <strong className="block font-medium">
                  {t(
                    "Marquer {count} transaction comme vérifiée|Marquer {count} transactions comme vérifiées",
                    { count: preview.verifiableCount }
                  )}
                </strong>
                <span className="text-slate-blue">
                  {t("Celles que le relevé ajoute et celles, déjà enregistrées, qu'il confirme.")}
                </span>
              </span>
            </label>
          )}
          {alert}
          <div className="mt-lg flex gap-md">
            <button
              type="button"
              className="btn btn-primary"
              // A statement that adds nothing may still confirm what the members recorded.
              disabled={busy || preview.importCount + (verify ? preview.verifiableCount : 0) === 0}
              onClick={() => void handleConfirm()}
            >
              {t("Confirmer l'import")}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={reset}>
              {t("Annuler")}
            </button>
          </div>
        </>
      )}

      {result && (
        <div role="status" className="card p-xl">
          <p className="font-medium">
            {t("{count} transaction importée.|{count} transactions importées.", {
              count: result.importedCount
            })}
          </p>
          {result.verifiedCount > 0 && (
            <p className="mt-xs text-sm text-slate-blue">
              {t(
                "{count} transaction est maintenant vérifiée.|{count} transactions sont maintenant vérifiées.",
                { count: result.verifiedCount }
              )}
            </p>
          )}
          {balance !== null && (
            <p className="mt-xs text-sm text-slate-blue">
              {t(
                "Votre solde est maintenant de {balance}. S'il diffère de celui de votre banque, ajustez-le.",
                { balance: formatCents(balance.balanceCents) }
              )}
            </p>
          )}
          <MissingOccurrences occurrences={result.missingOccurrences} linked />
          <div className="mt-lg flex flex-wrap gap-md">
            <Link to={`/foyers/${foyer.id}/transactions`} className="btn btn-primary">
              {t("Voir les transactions")}
            </Link>
            {balance !== null && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAdjusting(true)}
              >
                {t("Ajuster le solde")}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={reset}>
              {t("Importer un autre fichier")}
            </button>
          </div>
          {alert}
        </div>
      )}

      {pastImports.length > 0 && (
        <div className="card mt-2xl p-xl">
          <h2 className="mb-md text-lg font-semibold">{t("Imports précédents")}</h2>
          <ul>
            {pastImports.map((batch) => (
              <ImportBatchRow
                key={batch.id}
                batch={batch}
                isAdmin={isAdmin}
                onUndo={() => void handleUndoClick(batch)}
              />
            ))}
          </ul>
        </div>
      )}

      <BalanceDialog account={adjusting ? balance : null} onClose={() => setAdjusting(false)} />
      <ConfirmDialog
        open={undoTarget !== null}
        title={t("Annuler cet import ?")}
        confirmLabel={t("Supprimer ces transactions")}
        onConfirm={() =>
          importsApi.undo(foyer.id, undoTarget!.id).then(() => {
            toast(t("Import annulé"));
            if (result?.id === undoTarget!.id) setResult(null);
            loadPastImports();
          })
        }
        onClose={() => setUndoTarget(null)}
      >
        {undoTarget && <UndoConsequences batch={undoTarget} />}
      </ConfirmDialog>
    </>
  );
}

function UndoConsequences({ batch }: { batch: ImportBatchDetail }) {
  const { editedCount, verifiedCount, linkedGoalEntryCount } = batch.affected;
  const touched = [
    editedCount > 0 &&
      t("{count} a été modifiée depuis.|{count} ont été modifiées depuis.", {
        count: editedCount
      }),
    verifiedCount > 0 &&
      t("{count} a été vérifiée.|{count} ont été vérifiées.", { count: verifiedCount }),
    linkedGoalEntryCount > 0 &&
      t(
        "{count} alimente un objectif d'épargne, dont le montant baissera.|{count} alimentent un objectif d'épargne, dont le montant baissera.",
        { count: linkedGoalEntryCount }
      )
  ].filter(Boolean);
  return (
    <>
      <p>
        {t(
          "La transaction créée par cet import sera supprimée.|Les {count} transactions créées par cet import seront supprimées.",
          { count: batch.importedCount }
        )}
      </p>
      {touched.length > 0 && (
        <ul className="mt-sm list-disc pl-lg text-expense-text">
          {touched.map((consequence) => (
            <li key={String(consequence)}>{consequence}</li>
          ))}
        </ul>
      )}
    </>
  );
}
