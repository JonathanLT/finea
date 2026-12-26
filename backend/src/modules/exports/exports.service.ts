import { toCsv } from "../../lib/csv.js";
import { translate, type Language, type MessageKey } from "../../lib/i18n.js";
import { displayName } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { foyerAccounts } from "../accounts/accounts.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { TRANSACTION_COLUMNS } from "../imports/csv-parser.js";
import { generateDueTransactionsForFoyer } from "../recurring-rules/generation.service.js";
import { listRecurringRules } from "../recurring-rules/recurring-rules.service.js";
import { listGoals } from "../savings-goals/savings-goals.service.js";
import {
  CATEGORY_LABELS,
  FREQUENCY_LABELS,
  TYPE_LABELS
} from "../transactions/transactions.labels.js";

interface Period {
  dateFrom?: Date;
  dateTo?: Date;
}

async function amountHeader(foyerId: string, language: Language, label: MessageKey = "Montant") {
  const foyer = await prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } });
  return `${translate(language, label)} (${foyer.currency})`;
}

const day = (iso: string | null) => (iso ? new Date(iso) : null);

/** Everything the import reads back, plus who recorded each transaction. */
export async function exportTransactions(foyerId: string, language: Language, period: Period) {
  await generateDueTransactionsForFoyer(foyerId, today());
  const transactions = await prisma.transaction.findMany({
    where: { foyerId, date: { gte: period.dateFrom, lte: period.dateTo } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    include: { recordedBy: true, linkedGoalEntry: { include: { goal: true } } }
  });
  const t = (key: MessageKey) => translate(language, key);
  const { amount, account, toAccount, ...columns } = TRANSACTION_COLUMNS;
  const categories = await foyerCategories(foyerId);
  const accounts = await foyerAccounts(foyerId);
  const several = accounts.own.length > 0;
  return toCsv(language, [
    [
      t(columns.date),
      t(columns.type),
      t(columns.category),
      await amountHeader(foyerId, language, amount),
      t(columns.note),
      t(columns.goalName),
      t("Saisie par"),
      ...(several ? [t(account), t(toAccount)] : [])
    ],
    ...transactions.map((transaction) => [
      transaction.date,
      t(TYPE_LABELS[transaction.type]),
      categories.label(language, transaction.category),
      transaction.amountCents,
      transaction.note,
      transaction.linkedGoalEntry?.goal.name ?? null,
      displayName(transaction.recordedBy),
      ...(several
        ? [
            accounts.label(language, transaction.accountId),
            transaction.type === "transfer"
              ? accounts.label(language, transaction.toAccountId)
              : null
          ]
        : [])
    ])
  ]);
}

export async function exportRecurringRules(foyerId: string, language: Language) {
  const rules = await listRecurringRules(foyerId);
  const categories = await foyerCategories(foyerId);
  const t = (key: MessageKey) => translate(language, key);
  return toCsv(language, [
    [
      t("Type"),
      t("Catégorie"),
      await amountHeader(foyerId, language),
      t("Libellé"),
      t("Fréquence"),
      t("Première échéance"),
      t("Date de fin"),
      t("Statut")
    ],
    ...rules.map((rule) => [
      t(TYPE_LABELS[rule.type]),
      categories.label(language, rule.category),
      rule.amountCents,
      rule.note,
      t(FREQUENCY_LABELS[rule.frequency]),
      day(rule.startDate),
      day(rule.endDate),
      !rule.active ? t("Désactivée") : rule.nextOccurrenceDate ? t("Active") : t("Terminée")
    ])
  ]);
}

/** One line per contribution or withdrawal; a goal without any still has its own. */
export async function exportSavingsGoals(foyerId: string, language: Language) {
  const goals = await listGoals(foyerId);
  const entries = await prisma.goalEntry.findMany({
    where: { foyerId },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }]
  });
  const t = (key: MessageKey) => translate(language, key);
  return toCsv(language, [
    [
      t("Objectif d'épargne"),
      await amountHeader(foyerId, language, "Montant cible"),
      t("Date cible"),
      await amountHeader(foyerId, language, "Montant épargné"),
      t("Date"),
      t("Type"),
      await amountHeader(foyerId, language),
      t("Libellé")
    ],
    ...goals.flatMap((goal) => {
      const columns = [
        goal.name,
        goal.targetAmountCents,
        day(goal.targetDate),
        goal.savedAmountCents
      ];
      const own = entries.filter((entry) => entry.goalId === goal.id);
      if (own.length === 0) return [[...columns, null, null, null, null]];
      return own.map((entry) => [
        ...columns,
        entry.date,
        entry.type === "contribution" ? t("Versement") : t("Retrait"),
        entry.amountCents,
        entry.note
      ]);
    })
  ]);
}

/** A file ready to be filled in, then imported. */
export async function exportTemplate(foyerId: string, language: Language) {
  const t = (key: MessageKey) => translate(language, key);
  const { amount, ...columns } = TRANSACTION_COLUMNS;
  const example = today();
  return toCsv(language, [
    [
      t(columns.date),
      t(columns.type),
      t(columns.category),
      await amountHeader(foyerId, language, amount),
      t(columns.note),
      t(columns.goalName)
    ],
    [example, t(TYPE_LABELS.expense), t(CATEGORY_LABELS.alimentation), 4590, t("Courses"), null],
    [example, t(TYPE_LABELS.income), t(CATEGORY_LABELS.salaire), 210000, t("Salaire"), null],
    [example, t(TYPE_LABELS.expense), t(CATEGORY_LABELS.epargne), 15000, null, t("Vacances")]
  ]);
}
