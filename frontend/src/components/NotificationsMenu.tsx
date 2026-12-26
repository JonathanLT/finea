import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bell, TriangleAlert } from "lucide-react";
import { alertsApi, type Alert, type UpcomingOccurrence } from "../services/alertsApi.js";
import { sentTransactions } from "../services/pendingTransactions.js";
import { formatMovement } from "../lib/movements.js";
import { formatDate } from "../lib/dates.js";
import { useStore } from "../lib/store.js";
import AlertList from "./AlertList.js";
import Menu from "./Menu.js";
import { t } from "../lib/i18n.js";

/** Recurring movements due within the next seven days, plus proactive alerts (012-proactive-alerts). */
export default function NotificationsMenu({ foyerId }: { foyerId: string }) {
  const { pathname } = useLocation();
  const sent = useStore(sentTransactions);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingOccurrence[]>([]);

  useEffect(() => {
    let stale = false;
    // The pages report their own loading errors; the bell just stays quiet.
    alertsApi
      .get(foyerId)
      .catch(() => ({ alerts: [], upcoming: [] }))
      .then((found) => {
        if (stale) return;
        setAlerts(found.alerts);
        setUpcoming(found.upcoming);
      });
    return () => {
      stale = true;
    };
  }, [foyerId, pathname, sent]);

  const label = [
    ...(alerts.length > 0 ? [t("{count} alerte|{count} alertes", { count: alerts.length })] : []),
    t("{count} échéance dans les 7 jours|{count} échéances dans les 7 jours", {
      count: upcoming.length
    })
  ].join(", ");

  return (
    <Menu
      wide
      label={t("Notifications : {summary}", { summary: label })}
      trigger={
        <span className="relative">
          <Bell size={24} strokeWidth={1.75} aria-hidden="true" />
          {(alerts.length > 0 || upcoming.length > 0) && (
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-ivory bg-expense-text" />
          )}
        </span>
      }
    >
      {alerts.length > 0 && (
        <div className="border-b border-line px-md py-sm">
          <AlertList alerts={alerts} />
        </div>
      )}
      <p className="px-md py-sm text-sm font-semibold">{t("Échéances des 7 prochains jours")}</p>
      {upcoming.length === 0 ? (
        <p className="px-md pb-md text-sm text-slate-blue">{t("Rien à prévoir cette semaine.")}</p>
      ) : (
        <ul className="max-h-72 overflow-y-auto">
          {upcoming.map((o) => (
            <li key={`${o.recurringRuleId}:${o.date}`} className="px-md py-sm text-sm">
              <span className="flex justify-between gap-md">
                <span className="name">{o.label}</span>
                <span className="whitespace-nowrap tabular-nums">{formatMovement(o)}</span>
              </span>
              <span className="text-xs text-slate-blue">{formatDate(o.date)}</span>
              {o.alert && (
                <span className="mt-xs flex items-start gap-xs text-xs font-medium text-warning-text">
                  <TriangleAlert
                    size={14}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="mt-px shrink-0"
                  />
                  {o.alert.label}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Menu>
  );
}
