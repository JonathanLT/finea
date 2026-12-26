import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { t } from "../lib/i18n.js";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

/** Native modal dialog: the browser handles focus trapping, Escape and focus return. */
export default function Modal({ open, title, onClose, wide = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (!open) dialog.close();
    else if (!dialog.open) {
      dialog.showModal();
      // The browser focuses the close button; a form to fill in starts at its first field.
      const field = dialog.querySelector<HTMLInputElement>(
        "input:not([type=radio], [type=checkbox], [type=file])"
      );
      if (field?.value === "") field.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] rounded-surface bg-surface p-xl text-ink ${wide ? "max-w-3xl" : "max-w-md"}`}
    >
      {open && (
        <>
          <div className="mb-lg flex items-center justify-between gap-md">
            <h2 id={titleId} className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Fermer")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:bg-ivory"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
