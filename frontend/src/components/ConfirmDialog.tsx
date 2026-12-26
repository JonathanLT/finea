import type { ReactNode } from "react";
import { t } from "../lib/i18n.js";
import { useSubmit } from "../lib/useSubmit.js";
import Modal from "./Modal.js";

interface Props {
  open: boolean;
  title: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Rejects when the action is refused, so that the dialog stays open and shows why. */
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
}

/** Asks before an action that cannot be undone from the same place (docs/DESIGN.md §7.1). */
export default function ConfirmDialog({ open, title, ...form }: Props) {
  return (
    <Modal open={open} title={title} onClose={form.onClose}>
      <ConfirmForm {...form} />
    </Modal>
  );
}

function ConfirmForm({
  confirmLabel,
  destructive = true,
  onConfirm,
  onClose,
  children
}: Omit<Props, "open" | "title">) {
  const { error, pending, handleSubmit } = useSubmit(() => onConfirm().then(onClose));
  return (
    <form onSubmit={handleSubmit}>
      <div className="text-sm text-slate-blue [overflow-wrap:anywhere]">{children}</div>
      {error && (
        <p role="alert" className="mt-md text-sm text-expense-text">
          {error}
        </p>
      )}
      <div className="mt-lg flex flex-wrap justify-end gap-sm">
        <button type="button" onClick={onClose} className="btn btn-secondary">
          {t("Annuler")}
        </button>
        <button
          type="submit"
          disabled={pending}
          className={`btn ${destructive ? "bg-danger text-white" : "btn-primary"}`}
        >
          {confirmLabel}
        </button>
      </div>
    </form>
  );
}
