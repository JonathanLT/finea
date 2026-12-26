import {
  ArrowLeftRight,
  Banknote,
  Ellipsis,
  HeartPulse,
  House,
  MonitorPlay,
  PiggyBank,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Ticket,
  TrainFront,
  Wallet,
  type LucideIcon
} from "lucide-react";
import type { TransactionCategory } from "../services/transactionsApi.js";

const ICONS: Record<TransactionCategory, LucideIcon | undefined> = {
  logement: House,
  alimentation: ShoppingCart,
  transport: TrainFront,
  loisirs: Ticket,
  sante: HeartPulse,
  abonnements: MonitorPlay,
  shopping: ShoppingBag,
  epargne: PiggyBank,
  autre: Ellipsis,
  salaire: Banknote,
  autres_revenus: Wallet,
  virement: ArrowLeftRight
};

/** The foyer's own categories share one icon. */
export const categoryIcon = (category: TransactionCategory) => ICONS[category] ?? Tag;

const TINTS: Record<TransactionCategory, string | undefined> = {
  logement: "bg-tint-blue text-real-line",
  alimentation: "bg-tint-gold text-champagne-dark",
  transport: "bg-tint-blue text-real-line",
  loisirs: "bg-tint-red text-expense-text",
  sante: "bg-tint-red text-expense-text",
  abonnements: "bg-tint-blue text-real-line",
  shopping: "bg-tint-gold text-champagne-dark",
  epargne: "bg-tint-gold text-champagne-dark",
  autre: "bg-soft-gray text-slate-blue",
  salaire: "bg-tint-green text-positive-text",
  autres_revenus: "bg-tint-green text-positive-text",
  virement: "bg-tint-blue text-real-line"
};

export default function CategoryIcon({ category }: { category: TransactionCategory }) {
  const Icon = categoryIcon(category);
  return (
    <span
      aria-hidden="true"
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TINTS[category] ?? "bg-tint-gold text-champagne-dark"}`}
    >
      <Icon size={20} />
    </span>
  );
}
