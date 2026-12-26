import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import { formatCents } from "../lib/currency.js";

interface Props {
  label: string;
  amountCents: number;
  Icon: LucideIcon;
  tint: string;
  /** Signed change: picks the arrow. Omit when there is nothing to compare with. */
  change?: { value: number; label: string; tone: string };
  note?: string;
  /** A small button for the corner of the card. */
  action?: ReactNode;
}

export default function StatCard({ label, amountCents, Icon, tint, change, note, action }: Props) {
  const Arrow = change && change.value < 0 ? ArrowDown : ArrowUp;
  const amount = formatCents(amountCents);
  return (
    <div className="card relative flex items-center gap-lg p-lg">
      <span
        aria-hidden="true"
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${tint}`}
      >
        <Icon size={26} />
      </span>
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {/* Four cards on one row leave no room for a million CFA francs in the larger size. */}
        <p
          className={`whitespace-nowrap font-semibold tabular-nums ${amount.length > 12 ? "text-xl" : "text-2xl"}`}
        >
          {amount}
        </p>
        <p className="mt-xs flex flex-wrap items-center gap-x-xs text-xs">
          {change && change.value !== 0 && (
            <Arrow
              size={14}
              strokeWidth={2.5}
              aria-hidden="true"
              className={`shrink-0 ${change.tone}`}
            />
          )}
          {change && (
            <strong className={`whitespace-nowrap font-semibold tabular-nums ${change.tone}`}>
              {change.label}
            </strong>
          )}
          <span className="text-slate-blue">{note}</span>
        </p>
      </div>
      {action}
    </div>
  );
}
