import type { ReactNode } from "react";

interface Props {
  title: string;
  /** Names the browser tab, when the title would not say which page this is. */
  tab?: string;
  subtitle: string;
  children?: ReactNode;
}

/** Page title and lead, with the page's main action or filter on the right. */
export default function PageHeader({ title, tab = title, subtitle, children }: Props) {
  return (
    <div className="mb-xl flex flex-wrap items-center justify-between gap-lg">
      <title>{`${tab} — Finéa`}</title>
      <div className="min-w-0 flex-1 basis-72">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-xs text-slate-blue">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
