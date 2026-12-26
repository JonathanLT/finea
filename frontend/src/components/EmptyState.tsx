import type { LucideIcon } from "lucide-react";

interface Props {
  Icon: LucideIcon;
  title: string;
  /** What the first entry will bring. */
  hint: string;
}

/** Stands for a list before its first entry. */
export default function EmptyState({ Icon, title, hint }: Props) {
  return (
    <div role="status" className="card flex flex-col items-center p-2xl text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-champagne-soft">
        <Icon size={40} strokeWidth={1.5} aria-hidden="true" className="text-champagne-dark" />
      </span>
      <p className="mt-lg font-semibold">{title}</p>
      <p className="mt-xs max-w-md text-sm text-slate-blue">{hint}</p>
    </div>
  );
}
