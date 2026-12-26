import { useLayoutEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, House, LogOut, Menu as MenuIcon, Search, Settings } from "lucide-react";
import { errorMessage } from "../services/apiClient.js";
import { authApi, type AuthUser } from "../services/authApi.js";
import { pushApi } from "../services/pushApi.js";
import { displayName } from "../lib/people.js";
import Avatar from "./Avatar.js";
import Menu from "./Menu.js";
import NotificationsMenu from "./NotificationsMenu.js";
import { t } from "../lib/i18n.js";

interface Props {
  me: AuthUser;
  foyerId?: string;
  onOpenNav: () => void;
}

export default function TopBar({ me, foyerId, onOpenNav }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [error, setError] = useState<string | null>(null);
  // Before the page can be clicked: afterwards, it could clear a message that just came.
  useLayoutEffect(() => setError(null), [pathname]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q")).trim();
    navigate(`/foyers/${foyerId}/transactions${q ? `?${new URLSearchParams({ q })}` : ""}`);
  }

  function handleLogout() {
    // Without the server's answer the session is still open: the sign-in page would hide it.
    authApi.logout().then(
      // This device is no longer the member's: their notifications stop too (038).
      () => pushApi.turnOff().finally(() => navigate("/auth")),
      (err) => setError(errorMessage(err))
    );
  }

  return (
    <header className="flex flex-wrap items-center gap-sm pb-xl">
      <button
        type="button"
        onClick={onOpenNav}
        aria-label={t("Ouvrir le menu")}
        className="flex h-11 w-11 items-center justify-center rounded-btn hover:bg-soft-gray/60 lg:hidden"
      >
        <MenuIcon size={24} aria-hidden="true" />
      </button>
      {foyerId && (
        <form
          role="search"
          onSubmit={handleSearch}
          className="relative order-last w-full sm:order-none sm:w-auto sm:max-w-xl sm:flex-1"
        >
          <Search
            size={20}
            aria-hidden="true"
            className="pointer-events-none absolute left-lg top-3 text-slate-blue"
          />
          <input
            type="search"
            name="q"
            aria-label={t("Rechercher une transaction ou une catégorie")}
            placeholder={t("Rechercher une transaction, une catégorie…")}
            className="min-h-11 w-full text-ellipsis rounded-card bg-soft-gray/70 pl-3xl pr-lg text-sm"
          />
        </form>
      )}
      <div className="ml-auto flex items-center gap-sm">
        {foyerId && <NotificationsMenu foyerId={foyerId} />}
        <Menu
          label={t("Compte de {name}", { name: displayName(me) })}
          trigger={
            <span className="flex items-center gap-sm px-sm">
              <Avatar person={me} />
              <span className="hidden max-w-48 truncate text-sm font-medium md:block">
                {displayName(me)}
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          }
        >
          {foyerId && (
            <Link to={`/foyers/${foyerId}/settings`} className="menu-item">
              <Settings size={18} aria-hidden="true" /> {t("Paramètres")}
            </Link>
          )}
          <Link to="/foyers" className="menu-item">
            <House size={18} aria-hidden="true" /> {t("Mes foyers")}
          </Link>
          <button type="button" onClick={handleLogout} className="menu-item">
            <LogOut size={18} aria-hidden="true" /> {t("Se déconnecter")}
          </button>
        </Menu>
      </div>
      {error && (
        <p role="alert" className="order-last w-full text-sm text-expense-text">
          {error}
        </p>
      )}
    </header>
  );
}
