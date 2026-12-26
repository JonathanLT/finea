import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { House, Plus } from "lucide-react";
import { foyersApi, type Foyer } from "../services/foyersApi.js";
import { errorMessage, takeReturnPage } from "../services/apiClient.js";
import DeleteAccount from "../components/DeleteAccount.js";
import PageHeader from "../components/PageHeader.js";
import RoleBadge from "../components/RoleBadge.js";
import { t } from "../lib/i18n.js";

/** Lists the member's foyers; as the home page, a single foyer opens directly. */
export default function FoyerSwitcher({ openSingle = false }: { openSingle?: boolean }) {
  const [foyers, setFoyers] = useState<Foyer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  // Signing in ends on the home page.
  useEffect(() => {
    const page = openSingle && takeReturnPage();
    if (page) navigate(page, { replace: true });
  }, [openSingle, navigate]);

  useEffect(() => {
    foyersApi
      .list()
      .then(setFoyers)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (openSingle && foyers?.length === 1)
    return <Navigate to={`/foyers/${foyers[0].id}/dashboard`} replace />;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("Vos foyers")} subtitle={t("Choisissez le budget à consulter.")}>
        <Link to="/foyers/new" className="btn btn-primary">
          <Plus size={18} aria-hidden="true" /> {t("Nouveau foyer")}
        </Link>
      </PageHeader>
      {error && (
        <p role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
      {!foyers && !error && <p className="text-slate-blue">{t("Chargement de vos foyers…")}</p>}
      {foyers?.length === 0 && (
        <>
          <p role="status" className="card p-2xl text-center text-sm text-slate-blue">
            {t("Vous n'appartenez à aucun foyer pour l'instant.")}
          </p>
          {/* The settings, which offer it too, belong to a household. */}
          <DeleteAccount className="link mt-lg min-h-11" />
        </>
      )}
      <ul className="flex flex-col gap-md">
        {foyers?.map((foyer) => (
          <li key={foyer.id}>
            <Link
              to={`/foyers/${foyer.id}/dashboard`}
              className="card flex items-center gap-lg p-lg transition-colors duration-150 hover:border-slate-blue"
            >
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-btn bg-ivory"
              >
                <House size={22} strokeWidth={1.75} />
              </span>
              <span className="name min-w-0 flex-1 font-medium">{foyer.name}</span>
              <RoleBadge role={foyer.myRole} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
