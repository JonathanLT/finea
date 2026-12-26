import {
  ArrowLeftRight,
  Calendar,
  Gauge,
  House,
  Landmark,
  Paperclip,
  PiggyBank,
  Tag,
  Upload,
  Users,
  type LucideIcon
} from "lucide-react";
import type { ActivityEntry } from "../services/activityApi.js";
import { activityDetail, describeActivity } from "../lib/activity.js";
import { formatDateTime } from "../lib/dates.js";

const ICONS: Record<ActivityEntry["subject"], LucideIcon> = {
  transaction: ArrowLeftRight,
  recurring_rule: Calendar,
  savings_goal: PiggyBank,
  budget: Gauge,
  member: Users,
  import: Upload,
  foyer: House,
  receipt: Paperclip,
  category: Tag,
  account: Landmark
};

export default function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  return (
    <ul className="divide-y divide-line">
      {entries.map((entry) => {
        const Icon = ICONS[entry.subject];
        const detail = activityDetail(entry);
        return (
          <li key={entry.id} className="flex items-start gap-md py-md text-sm">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint-blue"
            >
              <Icon size={18} strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block break-words">{describeActivity(entry)}</span>
              {detail && <span className="block text-xs text-slate-blue">{detail}</span>}
              <time dateTime={entry.createdAt} className="block text-xs text-slate-blue">
                {formatDateTime(entry.createdAt)}
              </time>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
