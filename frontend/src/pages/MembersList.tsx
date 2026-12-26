import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CircleCheck, History, House } from "lucide-react";
import { foyersApi, type PendingInvitation } from "../services/foyersApi.js";
import { errorMessage } from "../services/apiClient.js";
import { memberCount } from "../lib/people.js";
import { useFoyer } from "../components/AppLayout.js";
import ConfirmDialog from "../components/ConfirmDialog.js";
import InvitationRow from "../components/InvitationRow.js";
import MemberRow from "../components/MemberRow.js";
import Modal from "../components/Modal.js";
import PageHeader from "../components/PageHeader.js";
import TextFieldsForm from "../components/TextFieldsForm.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

const RULES = [
  t("Au moins un administrateur est requis."),
  t("Le dernier administrateur doit en nommer un autre avant de partir."),
  t("Un foyer ne peut être supprimé que par son dernier membre.")
];

export default function MembersList() {
  const { foyer, members, reload } = useFoyer();
  const navigate = useNavigate();

  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openModal, setOpenModal] = useState<
    "rename" | "invite" | "reset" | "delete" | "leave" | null
  >(null);
  const closeModal = () => setOpenModal(null);

  const isAdmin = foyer.myRole === "admin";
  const isSoleMember = members.length === 1;
  const isSoleAdmin = isAdmin && members.filter((m) => m.role === "admin").length === 1;

  function loadInvitations() {
    return foyersApi
      .listInvitations(foyer.id)
      .then(setInvitations)
      .catch((err) => setError(errorMessage(err)));
  }
  useEffect(() => {
    if (isAdmin) void loadInvitations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foyer.id, isAdmin]);

  /** After a successful change: a failed refresh is reported on the page, not as a refusal. */
  function refresh(message: string) {
    toast(message);
    setError(null);
    return reload().catch((err) => setError(errorMessage(err)));
  }

  async function handleInvite(email: string) {
    // The invitation stays, ready to be sent again, when only its email could not leave.
    await foyersApi.invite(foyer.id, email).finally(loadInvitations);
    closeModal();
    toast(t("Invitation envoyée à {email}", { email }));
  }

  return (
    <>
      <PageHeader
        title={t("Mon foyer")}
        subtitle={t("Gérez les membres de votre foyer et les paramètres du groupe.")}
      />

      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-lg lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-lg">
          <section className="card flex items-center gap-lg p-lg">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-ivory"
            >
              <House size={28} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="name font-semibold">{foyer.name}</h2>
              <p className="text-sm text-slate-blue">{memberCount(members.length)}</p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setOpenModal("rename")}
                className="btn btn-secondary"
              >
                {t("Modifier")}
              </button>
            )}
          </section>

          <section className="card p-lg">
            <div className="flex flex-wrap items-center justify-between gap-md">
              <h2 className="text-lg font-semibold">{t("Membres du foyer")}</h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setOpenModal("invite")}
                  className="btn btn-primary"
                >
                  {t("Inviter un membre")}
                </button>
              )}
            </div>
            <ul className="mt-sm divide-y divide-line">
              {members.map((member, index) => (
                <MemberRow
                  key={member.userId}
                  member={member}
                  index={index}
                  isCallerAdmin={isAdmin}
                  onRemove={(userId) =>
                    foyersApi
                      .removeMember(foyer.id, userId)
                      .then(() => refresh(t("Membre retiré du foyer")))
                  }
                  onPromoteToAdmin={(userId) =>
                    foyersApi
                      .promoteToAdmin(foyer.id, userId)
                      .then(() => refresh(t("Administrateur nommé")))
                  }
                />
              ))}
            </ul>
            {invitations.length > 0 && (
              <>
                <h3 className="mt-md font-semibold">{t("Invitations en attente")}</h3>
                <ul className="divide-y divide-line">
                  {invitations.map((invitation) => (
                    <InvitationRow
                      key={invitation.id}
                      invitation={invitation}
                      onResend={(email) => {
                        setError(null);
                        handleInvite(email).catch((err) => setError(errorMessage(err)));
                      }}
                      onCancel={(id) =>
                        foyersApi.cancelInvitation(foyer.id, id).then(() => {
                          toast(t("Invitation retirée"));
                          return loadInvitations();
                        })
                      }
                    />
                  ))}
                </ul>
              </>
            )}
            <Link to={`/foyers/${foyer.id}/activity`} className="link min-h-11">
              <History size={18} aria-hidden="true" /> {t("Voir l'activité du foyer")}
            </Link>
          </section>
        </div>

        <section className="card p-xl">
          <h2 className="text-lg font-semibold">{t("Règles du foyer")}</h2>
          <ul className="mt-lg flex flex-col gap-lg text-sm">
            {RULES.map((rule) => (
              <li key={rule} className="flex gap-md">
                <CircleCheck size={20} aria-hidden="true" className="shrink-0 text-positive-text" />
                {rule}
              </li>
            ))}
          </ul>
          <div className="mt-xl flex flex-wrap gap-md border-t border-line pt-lg">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setOpenModal("reset")}
                className="btn btn-secondary text-expense-text"
              >
                {t("Remettre le foyer à zéro")}
              </button>
            )}
            {isSoleMember ? (
              <button
                type="button"
                onClick={() => setOpenModal("delete")}
                className="btn btn-secondary text-expense-text"
              >
                {t("Supprimer le foyer")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpenModal("leave")}
                disabled={isSoleAdmin}
                title={isSoleAdmin ? t("Nommez d'abord un autre administrateur") : undefined}
                className="btn btn-secondary text-expense-text"
              >
                {t("Quitter le foyer")}
              </button>
            )}
          </div>
        </section>
      </div>

      <Modal open={openModal === "rename"} title={t("Modifier le foyer")} onClose={closeModal}>
        <TextFieldsForm
          fields={[{ name: "name", label: t("Nom du foyer"), initial: foyer.name }]}
          submitLabel={t("Enregistrer")}
          onSubmit={({ name }) =>
            foyersApi
              .update(foyer.id, { name })
              .then(() => refresh(t("Modifications enregistrées")))
              .then(closeModal)
          }
          onCancel={closeModal}
        />
      </Modal>
      <Modal open={openModal === "invite"} title={t("Inviter un membre")} onClose={closeModal}>
        <TextFieldsForm
          fields={[{ name: "email", label: t("Adresse e-mail"), type: "email" }]}
          submitLabel={t("Envoyer l'invitation")}
          onSubmit={({ email }) => handleInvite(email)}
          onCancel={closeModal}
        />
      </Modal>
      <ConfirmDialog
        open={openModal === "reset"}
        title={t("Remettre « {name} » à zéro ?", { name: foyer.name })}
        confirmLabel={t("Tout effacer")}
        onConfirm={() =>
          foyersApi.reset(foyer.id).then(() => refresh(t("Le foyer est remis à zéro")))
        }
        onClose={closeModal}
      >
        <p>
          {t(
            "Cette action est définitive. Si vous voulez garder vos données, exportez-les d'abord."
          )}{" "}
          <Link to={`/foyers/${foyer.id}/settings#export`} className="underline">
            {t("Exporter mes données")}
          </Link>
        </p>
        <ul className="mt-md flex list-disc flex-col gap-sm pl-lg">
          <li>
            {t(
              "Seront effacés, pour tous les membres : les transactions et leurs justificatifs, les récurrences, l'épargne, les budgets, les imports, et les comptes et catégories que vous avez ajoutés. Le solde repart de zéro."
            )}
          </li>
          <li>
            {t(
              "Seront gardés : le nom du foyer, sa devise, ses membres, ses invitations et son activité."
            )}
          </li>
        </ul>
        <label className="mt-lg flex items-start gap-md text-ink">
          <input type="checkbox" required className="h-5 w-5 shrink-0 accent-primary" />
          {t("J'ai compris que ces données seront perdues")}
        </label>
      </ConfirmDialog>
      <ConfirmDialog
        open={openModal === "leave"}
        title={t("Quitter le foyer « {name} » ?", { name: foyer.name })}
        confirmLabel={t("Quitter le foyer")}
        onConfirm={() => foyersApi.leave(foyer.id).then(() => navigate("/foyers"))}
        onClose={closeModal}
      >
        {t(
          "Vous n'aurez plus accès à ses finances. Il faudra une nouvelle invitation pour revenir."
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={openModal === "delete"}
        title={t("Supprimer « {name} » ?", { name: foyer.name })}
        confirmLabel={t("Supprimer définitivement")}
        onConfirm={() => foyersApi.delete(foyer.id).then(() => navigate("/foyers"))}
        onClose={closeModal}
      >
        {t(
          "Cette action est définitive : le foyer et son historique seront supprimés pour toujours."
        )}
      </ConfirmDialog>
    </>
  );
}
