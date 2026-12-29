import { Link, NavLink } from "react-router-dom";
import {
  ArrowLeftRight,
  Calendar,
  ChartColumn,
  ChartLine,
  ChevronRight,
  CircleMinus,
  CirclePlus,
  Gauge,
  House,
  PiggyBank,
  Settings,
  Upload,
  Users
} from "lucide-react";
import type { Foyer } from "../services/foyersApi.js";
import { memberCount } from "../lib/people.js";
import Logo from "./Logo.js";
import Wave from "./Wave.js";
import { t } from "../lib/i18n.js";

const NAV_ITEMS = [
  { to: "dashboard", label: t("Tableau de bord"), Icon: House },
  { to: "transactions", label: t("Transactions"), Icon: ArrowLeftRight },
  { to: "incomes", label: t("Revenus"), Icon: CirclePlus },
  { to: "expenses", label: t("Dépenses"), Icon: CircleMinus },
  { to: "recurring-rules", label: t("Récurrences"), Icon: Calendar },
  { to: "budgets", label: t("Budgets"), Icon: Gauge },
  { to: "projections", label: t("Projections"), Icon: ChartLine },
  { to: "analyses", label: t("Analyses"), Icon: ChartColumn },
  { to: "savings-goals", label: t("Épargne"), Icon: PiggyBank },
  { to: "members", label: t("Membres du foyer"), Icon: Users },
  { to: "import", label: t("Importer des données"), Icon: Upload },
  { to: "settings", label: t("Paramètres"), Icon: Settings }
];

interface Props {
  foyer?: Foyer;
  members: number;
}

export default function Sidebar({ foyer, members }: Props) {
  const commit: string | undefined = import.meta.env.VITE_COMMIT;

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-night-blue text-white [&_a:focus-visible]:outline-champagne [&_a:focus-visible]:-outline-offset-2">
      <div className="px-2xl pb-xl pt-2xl">
        <Logo />
      </div>
      {foyer && (
        <>
          <nav aria-label={t("Navigation principale")} className="px-lg">
            <ul className="flex flex-col gap-xs">
              {NAV_ITEMS.map(({ to, label, Icon }) => (
                <li key={to}>
                  <NavLink
                    to={`/foyers/${foyer.id}/${to}`}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-lg rounded-btn px-lg text-sm transition-colors duration-150 ${
                        isActive ? "bg-white/15 font-medium" : "hover:bg-white/10"
                      }`
                    }
                  >
                    <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mx-lg my-lg border-t border-white/20 pt-lg">
            <Link
              to="/foyers"
              title={t("Changer de foyer")}
              className="flex items-center gap-lg rounded-btn px-lg py-sm hover:bg-white/10"
            >
              <House size={22} strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{foyer.name}</span>
                <span className="block text-xs">{memberCount(members)}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
      <div className="relative mt-auto shrink-0">
        <Wave className="h-24 w-full" />
        {/* White on the pale wave on purpose: half hidden (specs/042-deployed-commit). */}
        {commit && (
          <p className="absolute bottom-md left-md text-xs text-white">{commit.slice(0, 7)}</p>
        )}
      </div>
    </div>
  );
}
