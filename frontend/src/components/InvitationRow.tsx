import { useState } from "react";
import { EllipsisVertical, Mail, MailX, Send } from "lucide-react";
import type { PendingInvitation } from "../services/foyersApi.js";
import { formatDateTime } from "../lib/dates.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Menu from "./Menu.js";
import { t } from "../lib/i18n.js";

interface Props {
  invitation: PendingInvitation;
  onResend: (email: string) => void;
  /** Rejects when the action is refused, so that the dialog can show why. */
  onCancel: (invitationId: string) => Promise<unknown>;
}

/** An invited person who has not joined yet, shown to the admins only. */
export default function InvitationRow({ invitation, onResend, onCancel }: Props) {
  const { id, email, expiresAt } = invitation;
  const [cancelling, setCancelling] = useState(false);

  return (
    <li className="flex min-h-[72px] items-center gap-lg py-sm">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ivory"
      >
        <Mail size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="name font-medium">{email}</p>
        <p className="text-sm text-slate-blue">
          {t("Valable jusqu'au {date}", { date: formatDateTime(expiresAt) })}
        </p>
      </div>
      <Menu
        label={t("Actions pour {name}", { name: email })}
        trigger={<EllipsisVertical size={20} aria-hidden="true" className="text-link" />}
      >
        <button type="button" onClick={() => onResend(email)} className="menu-item">
          <Send size={18} aria-hidden="true" /> {t("Renvoyer l'invitation")}
        </button>
        <button
          type="button"
          onClick={() => setCancelling(true)}
          className="menu-item text-expense-text"
        >
          <MailX size={18} aria-hidden="true" /> {t("Retirer l'invitation")}
        </button>
      </Menu>
      <ConfirmDialog
        open={cancelling}
        title={t("Retirer l'invitation de {email} ?", { email })}
        confirmLabel={t("Retirer l'invitation")}
        onConfirm={() => onCancel(id)}
        onClose={() => setCancelling(false)}
      >
        {t(
          "Le lien reçu par e-mail ne fonctionnera plus. Vous pourrez inviter cette personne à nouveau."
        )}
      </ConfirmDialog>
    </li>
  );
}
