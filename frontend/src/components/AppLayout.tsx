import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useOutletContext, useParams } from "react-router-dom";
import { authApi, type AuthUser } from "../services/authApi.js";
import { foyersApi, type Foyer, type Member } from "../services/foyersApi.js";
import { errorMessage } from "../services/apiClient.js";
import ErrorBoundary from "./ErrorBoundary.js";
import OfflineBanner from "./OfflineBanner.js";
import Sidebar from "./Sidebar.js";
import Toaster from "./Toaster.js";
import TopBar from "./TopBar.js";
import { setAccounts } from "../services/accountsApi.js";
import { setCategories } from "../services/transactionsApi.js";
import { setCurrency } from "../lib/currency.js";
import { language, setLanguage, t } from "../lib/i18n.js";

interface FoyerContext {
  me: AuthUser;
  foyer: Foyer;
  members: Member[];
  /** Refreshes the user, foyer and members shown by the layout and its pages. */
  reload: () => Promise<void>;
}

/** Only for pages under /foyers/:foyerId, where the foyer is always loaded. */
export function useFoyer() {
  return useOutletContext<FoyerContext>();
}

interface Loaded {
  foyerId?: string;
  me: AuthUser;
  foyer?: Foyer;
  members: Member[];
}

export default function AppLayout() {
  const { foyerId } = useParams<{ foyerId: string }>();
  const { pathname } = useLocation();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navRef = useRef<HTMLDialogElement>(null);
  // To drop the late answer for a foyer that the member has just left.
  const shown = useRef(foyerId);
  shown.current = foyerId;

  const reload = useCallback(async () => {
    const [me, foyers, members] = await Promise.all([
      authApi.me(),
      foyersApi.list(),
      foyerId ? foyersApi.listMembers(foyerId) : []
    ]);
    if (shown.current !== foyerId) return;
    // The language follows the member from one device to another; their emails use it too.
    if (me.language === null) void authApi.updateMe({ language }).catch(() => undefined);
    else if (me.language !== language) return setLanguage(me.language);

    const foyer = foyers.find((f) => f.id === foyerId);
    if (foyer) {
      setCurrency(foyer.currency);
      setCategories(foyer.categories ?? []);
      setAccounts(foyer.accounts ?? []);
    }
    setLoaded({ foyerId, me, foyer, members });
  }, [foyerId]);

  useEffect(() => {
    setError(null);
    reload().catch((err) => shown.current === foyerId && setError(errorMessage(err)));
  }, [reload, foyerId]);

  if (error) {
    return (
      <main className="mx-auto max-w-md p-xl pt-3xl">
        <p role="alert" className="text-expense-text">
          {error}
        </p>
        <Link to="/foyers" reloadDocument className="link mt-md">
          {t("Revenir à mes foyers")}
        </Link>
      </main>
    );
  }
  if (!loaded || loaded.foyerId !== foyerId)
    return <p className="p-xl text-slate-blue">{t("Chargement…")}</p>;

  const { me, foyer, members } = loaded;
  const sidebar = <Sidebar foyer={foyer} members={members.length} />;

  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>
      <dialog
        ref={navRef}
        aria-label={t("Menu")}
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself; a link also closes the drawer.
          const target = e.target as Element;
          if (target === navRef.current || target.closest("a")) navRef.current?.close();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] lg:hidden"
      >
        {sidebar}
      </dialog>
      <div className="min-w-0 px-lg py-lg sm:px-2xl">
        <TopBar me={me} foyerId={foyerId} onOpenNav={() => navRef.current?.showModal()} />
        <main className="mx-auto max-w-7xl pb-2xl">
          <OfflineBanner userId={me.id} />
          {/* Another page gets another chance. */}
          <ErrorBoundary key={pathname}>
            <Outlet context={{ me, foyer, members, reload }} />
          </ErrorBoundary>
        </main>
        <Toaster />
      </div>
    </div>
  );
}
