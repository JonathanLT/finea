import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "../services/authApi.js";
import { t } from "../lib/i18n.js";
import ConfirmDialog from "./ConfirmDialog.js";

/** The button and its confirmation: offered to a member with or without a household. */
export default function DeleteAccount({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {t("Supprimer mon compte")}
      </button>
      <ConfirmDialog
        open={open}
        title={t("Supprimer votre compte ?")}
        confirmLabel={t("Supprimer définitivement")}
        onConfirm={() =>
          authApi.deleteMe().then(() => navigate("/auth", { state: { accountDeleted: true } }))
        }
        onClose={() => setOpen(false)}
      >
        <p>
          {t(
            "Cette action est définitive. Si vous voulez garder vos données, exportez-les d'abord."
          )}
        </p>
        <ul className="mt-md flex list-disc flex-col gap-sm pl-lg">
          <li>
            {t("Les foyers dont vous êtes le seul membre seront supprimés, avec leur historique.")}
          </li>
          <li>
            {t(
              "Dans les autres, ce que vous avez enregistré restera. Votre nom n'y figurera plus que dans l'activité du foyer."
            )}
          </li>
        </ul>
      </ConfirmDialog>
    </>
  );
}
