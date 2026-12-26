import { useEffect, useState } from "react";
import { activityApi, type ActivityEntry } from "../services/activityApi.js";
import { errorMessage } from "../services/apiClient.js";
import { t } from "../lib/i18n.js";
import ActivityList from "../components/ActivityList.js";
import { useFoyer } from "../components/AppLayout.js";
import PageHeader from "../components/PageHeader.js";

export default function ActivityPage() {
  const { foyer } = useFoyer();
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function load(shown: ActivityEntry[]) {
    setPending(true);
    setError(null);
    try {
      const page = await activityApi.list(foyer.id, shown[shown.length - 1]?.createdAt);
      setEntries([...shown, ...page.entries]);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    void load([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foyer.id]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={t("Activité du foyer")}
        subtitle={t("Qui a ajouté, modifié ou supprimé quoi.")}
      />
      {error && (
        <p role="alert" className="mb-md text-sm text-expense-text">
          {error}
        </p>
      )}
      {!entries && !error && <p className="text-slate-blue">{t("Chargement…")}</p>}
      {entries?.length === 0 && (
        <p role="status" className="card p-2xl text-center text-sm text-slate-blue">
          {t("Rien pour l'instant : chaque changement fait par un membre apparaîtra ici.")}
        </p>
      )}
      {entries && entries.length > 0 && (
        <div className="card px-xl py-sm">
          <ActivityList entries={entries} />
        </div>
      )}
      {hasMore && (
        <button
          type="button"
          disabled={pending}
          onClick={() => void load(entries!)}
          className="btn btn-secondary mx-auto mt-lg flex"
        >
          {t("Voir plus")}
        </button>
      )}
    </div>
  );
}
