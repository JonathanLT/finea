import type { ImportBatch } from "../services/importsApi.js";
import { formatDateTime } from "../lib/dates.js";
import { t } from "../lib/i18n.js";

interface Props {
  batch: ImportBatch;
  isAdmin: boolean;
  onUndo: (batch: ImportBatch) => void;
}

/** One past import: file name, counts, undone state, and an undo action visible only to admins. */
export default function ImportBatchRow({ batch, isAdmin, onUndo }: Props) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-md border-b border-line py-md last:border-0">
      <div className="min-w-0">
        <p className="name font-medium">{batch.fileName}</p>
        <p className="text-sm text-slate-blue">
          {[
            formatDateTime(batch.createdAt),
            t("{count} importée|{count} importées", { count: batch.importedCount }),
            t("{count} doublon|{count} doublons", { count: batch.duplicateCount }),
            t("{count} problème|{count} problèmes", { count: batch.problemCount }),
            ...(batch.undoneAt ? [t("import annulé")] : [])
          ].join(", ")}
        </p>
      </div>
      {isAdmin && !batch.undoneAt && batch.importedCount > 0 && (
        <button type="button" className="btn btn-secondary" onClick={() => onUndo(batch)}>
          {t("Annuler cet import")}
        </button>
      )}
    </li>
  );
}
