import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CircleHelp,
  Download,
  House,
  Lock,
  Palette,
  Smartphone,
  Landmark,
  Tags,
  User,
  type LucideIcon
} from "lucide-react";
import { authApi } from "../services/authApi.js";
import { foyersApi } from "../services/foyersApi.js";
import { pushApi } from "../services/pushApi.js";
import { currencyLabel } from "../lib/currency.js";
import { displayName, memberCount } from "../lib/people.js";
import { useSubmit } from "../lib/useSubmit.js";
import { useFoyer } from "../components/AppLayout.js";
import AccountSettings from "../components/AccountSettings.js";
import Avatar from "../components/Avatar.js";
import CategorySettings from "../components/CategorySettings.js";
import ConfirmDialog from "../components/ConfirmDialog.js";
import CurrencySelect from "../components/CurrencySelect.js";
import DataExport from "../components/DataExport.js";
import DeleteAccount from "../components/DeleteAccount.js";
import DisplaySettings from "../components/DisplaySettings.js";
import InstallApp from "../components/InstallApp.js";
import Modal from "../components/Modal.js";
import NotificationSettings from "../components/NotificationSettings.js";
import PageHeader from "../components/PageHeader.js";
import ReceiptUsage from "../components/ReceiptUsage.js";
import ThresholdSetting from "../components/ThresholdSetting.js";
import TextFieldsForm from "../components/TextFieldsForm.js";
import { toast } from "../components/Toaster.js";
import { t } from "../lib/i18n.js";

const QUESTIONS = [
  {
    question: t("Comment le solde de fin de mois est-il estimé ?"),
    answer: t(
      "On part du solde d'aujourd'hui, puis on compte ce qui est déjà prévu d'ici la fin du mois et ce que vos catégories devraient encore coûter, d'après leur budget ou vos trois derniers mois. Le détail est dans Projections."
    )
  },
  {
    question: t("Qui voit les données du foyer ?"),
    answer: t(
      "Ses membres, et personne d'autre. Chacun peut ajouter, modifier et supprimer des transactions. Seuls les administrateurs gèrent les membres, la devise et les imports."
    )
  },
  {
    question: t("Comment reprendre l'historique de ma banque ?"),
    answer: t(
      "Téléchargez votre relevé au format CSV ou OFX sur le site de votre banque, puis choisissez-le dans « Importer des données », sans le modifier. Rien n'est enregistré avant votre confirmation."
    )
  },
  {
    question: t("Que se passe-t-il quand je désactive une récurrence ?"),
    answer: t(
      "Elle ne crée plus de transaction, et celles déjà créées restent. Si vous la réactivez, les échéances passées entre-temps ne sont pas rattrapées."
    )
  },
  {
    question: t("Pourquoi je ne reçois pas d'e-mails ?"),
    answer: t(
      "Vérifiez que les notifications voulues sont cochées, envoyez-vous un e-mail de test, puis regardez dans vos courriers indésirables."
    )
  }
];

export default function SettingsPage() {
  const { me, foyer, members, reload } = useFoyer();
  const [editing, setEditing] = useState(false);
  const [newCurrency, setNewCurrency] = useState<string | null>(null);
  const otherDevices = useSubmit(() =>
    pushApi
      .endpoint()
      .then(authApi.logoutOtherDevices)
      .then(() => toast(t("Vos autres appareils sont déconnectés")))
  );

  // Emails link to #notifications, which the browser looks for before the page is rendered.
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  const sections: { id: string; title: string; Icon: LucideIcon; content: ReactNode }[] = [
    {
      id: "profile",
      title: t("Mon profil"),
      Icon: User,
      content: (
        <div className="flex flex-wrap items-center gap-lg">
          <Avatar person={me} />
          <div className="min-w-0 flex-1">
            <p className="name font-medium">{displayName(me)}</p>
            <p className="name text-sm text-slate-blue">{me.email}</p>
          </div>
          <button type="button" onClick={() => setEditing(true)} className="btn btn-secondary">
            {t("Modifier")}
          </button>
        </div>
      )
    },
    {
      id: "foyer",
      title: t("Mon foyer"),
      Icon: House,
      content: (
        <>
          <div className="mb-lg flex flex-wrap items-center gap-lg">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-btn bg-ivory"
            >
              <House size={22} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="name font-medium">{foyer.name}</p>
              <p className="text-sm text-slate-blue">{memberCount(members.length)}</p>
            </div>
            <Link to={`/foyers/${foyer.id}/members`} className="btn btn-secondary">
              {t("Gérer")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="max-w-xs">
            <CurrencySelect
              value={foyer.currency}
              disabled={foyer.myRole !== "admin"}
              onChange={setNewCurrency}
            />
          </div>
          {foyer.myRole !== "admin" && (
            <p className="mt-sm text-sm text-slate-blue">
              {t("Seul un administrateur peut changer la devise.")}
            </p>
          )}
          <ThresholdSetting />
          <ReceiptUsage foyerId={foyer.id} />
        </>
      )
    },
    { id: "accounts", title: t("Comptes"), Icon: Landmark, content: <AccountSettings /> },
    { id: "categories", title: t("Catégories"), Icon: Tags, content: <CategorySettings /> },
    { id: "display", title: t("Affichage"), Icon: Palette, content: <DisplaySettings /> },
    {
      id: "notifications",
      title: t("Notifications"),
      Icon: Bell,
      content: <NotificationSettings />
    },
    { id: "app", title: t("Application"), Icon: Smartphone, content: <InstallApp /> },
    {
      id: "export",
      title: t("Exporter mes données"),
      Icon: Download,
      content: <DataExport foyerId={foyer.id} />
    },
    {
      id: "security",
      title: t("Sécurité"),
      Icon: Lock,
      content: (
        <>
          <form onSubmit={otherDevices.handleSubmit}>
            <p className="mb-lg text-sm text-slate-blue">
              {t(
                "Vous vous connectez avec Google : Finéa ne connaît pas votre mot de passe. Si vous avez perdu un appareil ou utilisé un ordinateur partagé, déconnectez-le ici."
              )}
            </p>
            {otherDevices.error && (
              <p role="alert" className="mb-md text-sm text-expense-text">
                {otherDevices.error}
              </p>
            )}
            <button type="submit" disabled={otherDevices.pending} className="btn btn-secondary">
              {t("Déconnecter mes autres appareils")}
            </button>
          </form>
          <div className="mt-xl border-t border-line pt-lg">
            <DeleteAccount className="btn btn-secondary text-expense-text" />
          </div>
        </>
      )
    },
    {
      id: "help",
      title: t("Aide"),
      Icon: CircleHelp,
      content: (
        <div className="divide-y divide-line">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="text-sm">
              <summary className="cursor-pointer py-md font-medium">{question}</summary>
              <p className="pb-md leading-relaxed text-slate-blue">{answer}</p>
            </details>
          ))}
        </div>
      )
    }
  ];

  return (
    <>
      <PageHeader
        title={t("Paramètres")}
        subtitle={t("Personnalisez Finéa pour vous et votre foyer.")}
      />

      <div className="grid grid-cols-1 items-start gap-xl md:grid-cols-[15rem_minmax(0,48rem)]">
        <nav
          aria-label={t("Rubriques des paramètres")}
          className="sticky top-lg hidden text-sm md:block"
        >
          <ul className="flex flex-col gap-xs">
            {sections.map(({ id, title, Icon }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="flex min-h-11 items-center gap-md rounded-btn px-md hover:bg-soft-gray/60"
                >
                  <Icon size={18} aria-hidden="true" /> {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-lg">
          {sections.map(({ id, title, content }) => (
            <section
              key={id}
              id={id}
              aria-labelledby={`${id}-title`}
              className="card scroll-mt-lg p-xl"
            >
              <h2 id={`${id}-title`} className="mb-lg text-lg font-semibold">
                {title}
              </h2>
              {content}
            </section>
          ))}
        </div>
      </div>

      <Modal open={editing} title={t("Modifier mon profil")} onClose={() => setEditing(false)}>
        <TextFieldsForm
          fields={[
            { name: "firstName", label: t("Prénom"), initial: me.firstName ?? "" },
            { name: "lastName", label: t("Nom"), initial: me.lastName ?? "" }
          ]}
          submitLabel={t("Enregistrer")}
          onSubmit={({ firstName, lastName }) =>
            authApi
              .updateMe({ firstName, lastName })
              .then(reload)
              .then(() => {
                setEditing(false);
                toast(t("Profil enregistré"));
              })
          }
          onCancel={() => setEditing(false)}
        />
      </Modal>

      <ConfirmDialog
        open={newCurrency !== null}
        title={t("Changer la devise du foyer ?")}
        confirmLabel={t("Changer la devise")}
        destructive={false}
        onConfirm={() =>
          foyersApi
            .update(foyer.id, { currency: newCurrency! })
            .then(reload)
            .then(() => toast(t("Devise enregistrée")))
        }
        onClose={() => setNewCurrency(null)}
      >
        {newCurrency && (
          <p>
            {t(
              "Tous les montants du foyer s'afficheront en {currency}, pour tous ses membres. Ils ne sont pas convertis : 100 restent 100.",
              { currency: currencyLabel(newCurrency) }
            )}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
