import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { TransactionCategory } from "../services/transactionsApi.js";
import { useFoyer } from "./AppLayout.js";

interface Props {
  category: TransactionCategory;
  dateFrom: string;
  dateTo: string;
  /** Only those that this member recorded. */
  member?: string;
  className: string;
  children: ReactNode;
}

/** Leads from a category's total to the expenses that make it up. */
export default function ExpensesLink({
  category,
  dateFrom,
  dateTo,
  member,
  className,
  children
}: Props) {
  const { foyer } = useFoyer();
  return (
    <Link
      to={`/foyers/${foyer.id}/expenses?${new URLSearchParams({ category, dateFrom, dateTo, ...(member && { member }) })}`}
      className={className}
    >
      {children}
      <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-slate-blue" />
    </Link>
  );
}
