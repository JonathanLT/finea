import { CircleAlert, TriangleAlert } from "lucide-react";
import type { Alert } from "../services/alertsApi.js";

/** Each alert carries its own words and icon: the colour only reinforces them. */
export default function AlertList({ alerts }: { alerts: Alert[] }) {
  return (
    <ul className="flex flex-col gap-sm text-sm">
      {alerts.map(({ key, severity, label }) => {
        const Icon = severity === "danger" ? CircleAlert : TriangleAlert;
        return (
          <li
            key={key}
            className={`flex items-start gap-sm ${
              severity === "danger" ? "text-expense-text" : "text-warning-text"
            }`}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
            {label}
          </li>
        );
      })}
    </ul>
  );
}
