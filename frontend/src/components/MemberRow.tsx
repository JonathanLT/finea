import { useState } from "react";
import { Crown, EllipsisVertical, UserMinus } from "lucide-react";
import type { Member } from "../services/foyersApi.js";
import { displayName } from "../lib/people.js";
import Avatar from "./Avatar.js";
import ConfirmDialog from "./ConfirmDialog.js";
import Menu from "./Menu.js";
import { t } from "../lib/i18n.js";

const AVATAR_COLORS = ["bg-[#126A46]", "bg-[#1D5FA6]", "bg-[#B92A36]", "bg-[#42566A]"];

interface Props {
  member: Member;
  /** Position in the list, which picks the avatar color. */
  index: number;
  isCallerAdmin: boolean;
  /** Both reject when the action is refused, so that the dialog can show why. */
  onRemove: (userId: string) => Promise<unknown>;
  onPromoteToAdmin: (userId: string) => Promise<unknown>;
}

export default function MemberRow({
  member,
  index,
  isCallerAdmin,
  onRemove,
  onPromoteToAdmin
}: Props) {
  const name = displayName(member);
  const isAdmin = member.role === "admin";
  const [confirming, setConfirming] = useState<"remove" | "promote" | null>(null);
  const close = () => setConfirming(null);

  return (
    <li className="flex min-h-[72px] items-center gap-lg py-sm">
      <Avatar person={member} className={AVATAR_COLORS[index % AVATAR_COLORS.length]} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-sm">
          <span className="name font-medium">{name}</span>
          {isAdmin && (
            <Crown size={16} aria-hidden="true" className="shrink-0 text-champagne-dark" />
          )}
        </p>
        <p className="name text-sm text-slate-blue">
          {isAdmin ? t("Administrateur") : t("Membre")}
          {name !== member.email && ` • ${member.email}`}
        </p>
      </div>
      {isCallerAdmin && !member.isMe && (
        <Menu
          label={t("Actions pour {name}", { name })}
          trigger={<EllipsisVertical size={20} aria-hidden="true" className="text-link" />}
        >
          {!isAdmin && (
            <button type="button" onClick={() => setConfirming("promote")} className="menu-item">
              <Crown size={18} aria-hidden="true" /> {t("Nommer administrateur")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming("remove")}
            className="menu-item text-expense-text"
          >
            <UserMinus size={18} aria-hidden="true" /> {t("Retirer du foyer")}
          </button>
        </Menu>
      )}
      <ConfirmDialog
        open={confirming === "promote"}
        title={t("Nommer {name} administrateur ?", { name })}
        confirmLabel={t("Nommer administrateur")}
        destructive={false}
        onConfirm={() => onPromoteToAdmin(member.userId)}
        onClose={close}
      >
        {t("Un administrateur peut inviter et retirer des membres, et modifier le foyer.")}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirming === "remove"}
        title={t("Retirer {name} du foyer ?", { name })}
        confirmLabel={t("Retirer du foyer")}
        onConfirm={() => onRemove(member.userId)}
        onClose={close}
      >
        {t(
          "Cette personne n'aura plus accès aux finances du foyer. Ses transactions sont conservées."
        )}
      </ConfirmDialog>
    </li>
  );
}
