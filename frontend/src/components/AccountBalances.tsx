import { Landmark, Pencil } from "lucide-react";
import { ACCOUNT_KINDS, accountName, isSavings, type AccountId } from "../services/accountsApi.js";
import type { AccountBalance } from "../services/dashboardApi.js";
import { formatCents } from "../lib/currency.js";
import { t } from "../lib/i18n.js";
import { useFoyer } from "./AppLayout.js";

interface Props {
  accounts: AccountBalance[];
  onAdjust: (account: { id: AccountId; balanceCents: number }) => void;
}

/** What each account holds today, for a foyer that has several (033). */
export default function AccountBalances({ accounts, onAdjust }: Props) {
  const { foyer } = useFoyer();
  const closed = new Set(foyer.accounts?.filter((a) => a.archived).map((a) => a.id));
  // A deleted account comes back if something recorded offline landed on it.
  const shown = accounts.filter(
    ({ id, balanceCents }) => !(id && closed.has(id)) || balanceCents !== 0
  );
  return (
    <section aria-labelledby="accounts" className="card mt-lg p-xl">
      <h2 id="accounts" className="mb-md flex items-center gap-md text-lg font-semibold">
        <Landmark size={24} aria-hidden="true" /> {t("Vos comptes")}
      </h2>
      <ul className="grid grid-cols-1 gap-md sm:grid-cols-2 xl:grid-cols-3">
        {shown.map(({ id, balanceCents }) => (
          <li
            key={id}
            className="flex items-center gap-sm rounded-field bg-ivory py-sm pl-lg pr-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="name block text-sm font-medium">{accountName(id)}</span>
              <span className="block text-xs text-slate-blue">
                {ACCOUNT_KINDS[isSavings(id) ? "savings" : "current"]}
              </span>
            </span>
            <span className="whitespace-nowrap font-semibold tabular-nums">
              {formatCents(balanceCents)}
            </span>
            <button
              type="button"
              onClick={() => onAdjust({ id, balanceCents })}
              aria-label={t("Ajuster le solde : {name}", { name: accountName(id) })}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-slate-blue hover:text-ink"
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
