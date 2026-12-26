import { useRef, useState } from "react";
import { ExternalLink, FileText, Upload } from "lucide-react";
import { ApiError } from "../services/apiClient.js";
import { receiptsApi } from "../services/receiptsApi.js";
import type { Transaction } from "../services/transactionsApi.js";
import { useSubmit } from "../lib/useSubmit.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Modal from "./Modal.js";
import { t } from "../lib/i18n.js";

const MAX_BYTES = 10 * 1024 * 1024;

interface Props {
  transaction: Transaction;
  /** The transaction's name, as the member reads it. */
  title: string;
  open: boolean;
  onClose: () => void;
  /** Once the receipt is saved or deleted, to say so and refresh the transaction. */
  onChange: (message: string) => Promise<unknown>;
}

export default function ReceiptDialog({ transaction, title, open, onClose, onChange }: Props) {
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <Modal open={open} title={t("Justificatif")} onClose={onClose}>
        <Receipt
          transaction={transaction}
          title={title}
          onChange={onChange}
          onDelete={() => setDeleting(true)}
        />
      </Modal>
      <ConfirmDialog
        open={deleting}
        title={t("Supprimer ce justificatif ?")}
        confirmLabel={t("Supprimer")}
        onConfirm={() =>
          receiptsApi.remove(transaction).then(() => {
            onClose();
            return onChange(t("Justificatif supprimé"));
          })
        }
        onClose={() => setDeleting(false)}
      >
        {t("Le fichier sera supprimé pour toujours. La transaction « {name} » reste.", {
          name: title
        })}
      </ConfirmDialog>
    </>
  );
}

function Receipt({
  transaction,
  title,
  onChange,
  onDelete
}: Omit<Props, "open" | "onClose"> & { onDelete: () => void }) {
  const { receipt } = transaction;
  const inputRef = useRef<HTMLInputElement>(null);
  const { error, pending, handleSubmit } = useSubmit(async () => {
    const input = inputRef.current!;
    const file = input.files?.[0];
    if (!file) return;
    try {
      // The server refuses it too, but only once it has travelled.
      if (file.size > MAX_BYTES) {
        throw new ApiError(413, t("Ce fichier dépasse la taille maximale autorisée de 10 Mo."));
      }
      await receiptsApi.save(transaction, file);
    } finally {
      // Otherwise choosing the same file again would do nothing.
      input.value = "";
    }
    await onChange(t("Justificatif enregistré"));
  });

  return (
    <>
      {!receipt ? (
        <p className="text-sm leading-relaxed text-slate-blue">
          {t(
            "Gardez la photo du reçu ou la facture avec cette transaction. Formats acceptés : JPEG, PNG ou PDF, 10 Mo maximum."
          )}
        </p>
      ) : receipt.contentType === "application/pdf" ? (
        <p className="flex items-center gap-md rounded-card border border-line bg-ivory p-lg text-sm">
          <FileText size={32} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 break-words">{receipt.fileName}</span>
        </p>
      ) : (
        <img
          src={receiptsApi.url(transaction)}
          alt={t("Justificatif de {name}", { name: title })}
          className="mx-auto max-h-[55vh] rounded-field border border-line"
        />
      )}
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={handleSubmit}
      />
      <div className="mt-lg flex flex-wrap justify-end gap-sm">
        {receipt && (
          <>
            <button
              type="button"
              onClick={onDelete}
              disabled={pending}
              className="btn btn-secondary text-expense-text"
            >
              {t("Supprimer")}
            </button>
            <a
              href={receiptsApi.url(transaction)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              <ExternalLink size={18} aria-hidden="true" /> {t("Ouvrir")}
            </a>
          </>
        )}
        <button
          type="button"
          onClick={() => inputRef.current!.click()}
          disabled={pending}
          className="btn btn-primary"
        >
          <Upload size={18} aria-hidden="true" />
          {pending ? t("Envoi…") : receipt ? t("Remplacer") : t("Choisir un fichier")}
        </button>
      </div>
    </>
  );
}
