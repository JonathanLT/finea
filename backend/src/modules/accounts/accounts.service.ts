import type { Account, AccountKind, TransactionType } from "@prisma/client";
import { fold } from "../../lib/fold.js";
import { HttpError } from "../../lib/httpError.js";
import { LANGUAGES, translate, type Language, type MessageKey } from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { today as currentDay } from "../../lib/today.js";
import { logActivity } from "../activity/activity.service.js";
import { generateDueTransactionsForFoyer } from "../recurring-rules/generation.service.js";
import { MAX_AMOUNT_CENTS } from "../transactions/transactions.validation.js";

/** The foyer's first account has no row of its own: it is written null (033). */
export type AccountId = string | null;
const MAIN: MessageKey = "Compte principal";

interface Movement {
  type: TransactionType;
  amountCents: number;
  accountId?: AccountId;
  /** Only for a transfer. */
  toAccountId?: AccountId;
}

/** What can be asked about a foyer's accounts, `own` being those besides the main one. */
export function accountsOf(own: Account[]) {
  const byId = new Map(own.map((account) => [account.id, account]));
  const isSavings = (id: AccountId = null) => id !== null && byId.get(id)?.kind === "savings";
  return {
    own,
    isSavings,
    /** Every write goes through here. An account deleted since is accepted: offline entries. */
    assertMatches({ type, accountId = null, toAccountId = null }: Omit<Movement, "amountCents">) {
      if ([accountId, toAccountId].some((id) => id !== null && !byId.has(id))) {
        throw new HttpError(400, "Ce compte est introuvable dans ce foyer.");
      }
      if (type === "transfer") {
        if (accountId === toAccountId)
          throw new HttpError(400, "Choisissez deux comptes différents.");
      } else if (isSavings(accountId)) {
        throw new HttpError(400, "Un compte d'épargne ne reçoit que des virements.");
      }
    },
    /** What a movement does to the foyer's balance, which leaves the savings accounts out. */
    effectCents({ type, amountCents, accountId, toAccountId }: Movement): number {
      if (type === "income") return amountCents;
      if (type === "expense") return -amountCents;
      return (isSavings(toAccountId) ? 0 : amountCents) - (isSavings(accountId) ? 0 : amountCents);
    },
    label: (language: Language, id: AccountId): string =>
      id === null ? translate(language, MAIN) : byId.get(id)!.name,
    find: (text: string): AccountId | undefined =>
      own.find(({ name }) => fold(name) === fold(text))?.id ??
      (LANGUAGES.some((language) => fold(translate(language, MAIN)) === fold(text))
        ? null
        : undefined)
  };
}
export type Accounts = ReturnType<typeof accountsOf>;

export async function foyerAccounts(foyerId: string): Promise<Accounts> {
  return accountsOf(
    await prisma.account.findMany({ where: { foyerId }, orderBy: { createdAt: "asc" } })
  );
}

/** A transfer alone has a second account. */
export function accountFields({
  type,
  accountId = null,
  toAccountId = null
}: Omit<Movement, "amountCents">) {
  return { accountId, toAccountId: type === "transfer" ? toAccountId : null };
}

/**
 * What the movements recorded up to `asOf` add up to in each account. Summed by the database: a
 * foyer's history only grows, and this runs on every dashboard load.
 */
async function movementsByAccount(foyerId: string, asOf: Date) {
  const [transactions, goalEntries] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["type", "accountId", "toAccountId"],
      where: { foyerId, date: { lte: asOf } },
      _sum: { amountCents: true }
    }),
    // What the members set aside in their goals (Savings Goals FR-004/FR-016), except the entries
    // made from an "Épargne" expense, which already left the balance once (008 research.md #7).
    prisma.goalEntry.groupBy({
      by: ["type"],
      where: { foyerId, date: { lte: asOf }, sourceTransactionId: null },
      _sum: { amountCents: true }
    })
  ]);
  const totals = new Map<AccountId, number>();
  const add = (id: AccountId, cents: number) => totals.set(id, (totals.get(id) ?? 0) + cents);
  for (const { type, accountId, toAccountId, _sum } of transactions) {
    const cents = _sum.amountCents ?? 0;
    add(accountId, type === "income" ? cents : -cents);
    if (type === "transfer") add(toAccountId, cents);
  }
  for (const { type, _sum } of goalEntries) {
    add(null, (type === "contribution" ? -1 : 1) * (_sum.amountCents ?? 0));
  }
  return totals;
}

/** What each account holds once every movement recorded up to `asOf` has happened. */
export async function accountBalances(foyerId: string, accounts: Accounts, asOf: Date) {
  const [foyer, movements] = await Promise.all([
    prisma.foyer.findUniqueOrThrow({ where: { id: foyerId } }),
    movementsByAccount(foyerId, asOf)
  ]);
  return new Map<AccountId, number>(
    [{ id: null, openingBalanceCents: foyer.openingBalanceCents }, ...accounts.own].map(
      ({ id, openingBalanceCents }) => [id, openingBalanceCents + (movements.get(id) ?? 0)]
    )
  );
}

/** The foyer's balance: all its accounts, except the savings ones (033 FR-005). */
export async function balanceCents(foyerId: string, accounts: Accounts, asOf: Date) {
  const balances = await accountBalances(foyerId, accounts, asOf);
  return [...balances].reduce(
    (sum, [id, cents]) => (accounts.isSavings(id) ? sum : sum + cents),
    0
  );
}

function assertBalance(cents: number) {
  if (Math.abs(cents) > MAX_AMOUNT_CENTS) throw new HttpError(400, "Ce montant est trop élevé.");
  return cents;
}

async function findOwn(foyerId: string, id: string) {
  const account = await prisma.account.findFirst({ where: { id, foyerId, archivedAt: null } });
  if (!account) throw new HttpError(404, "Ce compte est introuvable dans ce foyer.");
  return account;
}

/**
 * Makes today's balance the one the bank shows, by moving the opening balance: no income or
 * expense is invented (023 FR-002). Computed from the movements alone, so that two members
 * doing it at once do not correct twice.
 */
export async function setCurrentBalance(
  foyerId: string,
  actorUserId: string,
  amountCents: number,
  accountId: AccountId = null
) {
  const account = accountId === null ? null : await findOwn(foyerId, accountId);
  const today = currentDay();
  await generateDueTransactionsForFoyer(foyerId, today);
  const movements = await movementsByAccount(foyerId, today);
  const openingBalanceCents = assertBalance(amountCents - (movements.get(accountId) ?? 0));
  await prisma.$transaction(async (tx) => {
    if (account) {
      await tx.account.update({ where: { id: account.id }, data: { openingBalanceCents } });
    } else {
      await tx.foyer.update({ where: { id: foyerId }, data: { openingBalanceCents } });
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: account ? "account" : "foyer",
      details: account ? { name: account.name, amountCents } : { amountCents }
    });
  });
}

async function assertNameIsFree(foyerId: string, name: string, exceptId?: string) {
  const own = await prisma.account.findMany({
    where: { foyerId, archivedAt: null, id: { not: exceptId } }
  });
  if (accountsOf(own).find(name) !== undefined) {
    throw new HttpError(409, "Ce compte existe déjà.");
  }
}

export async function createAccount(
  foyerId: string,
  actorUserId: string,
  input: { name: string; kind: AccountKind; balanceCents: number }
) {
  await assertNameIsFree(foyerId, input.name);
  const openingBalanceCents = assertBalance(input.balanceCents);
  await prisma.$transaction(async (tx) => {
    const { name, kind } = input;
    await tx.account.create({ data: { foyerId, name, kind, openingBalanceCents } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "created",
      subject: "account",
      details: { name }
    });
  });
}

export async function renameAccount(
  foyerId: string,
  actorUserId: string,
  id: string,
  name: string
) {
  await findOwn(foyerId, id);
  await assertNameIsFree(foyerId, name, id);
  await prisma.$transaction(async (tx) => {
    await tx.account.update({ where: { id }, data: { name } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "account",
      details: { name }
    });
  });
}

/** Removes an account that never served; hides one that is empty, whose history stays. */
export async function deleteAccount(foyerId: string, actorUserId: string, id: string) {
  const { name } = await findOwn(foyerId, id);
  const uses = { foyerId, OR: [{ accountId: id }, { toAccountId: id }] };
  if ((await prisma.recurringRule.count({ where: { ...uses, active: true } })) > 0) {
    throw new HttpError(409, "Une récurrence active utilise encore ce compte.");
  }
  const served =
    (await prisma.transaction.count({ where: uses })) +
    (await prisma.recurringRule.count({ where: uses }));
  if (served > 0) {
    // Including what is recorded ahead of time.
    const accounts = await foyerAccounts(foyerId);
    const balances = await accountBalances(foyerId, accounts, new Date("9999-12-31"));
    if (balances.get(id) !== 0) {
      throw new HttpError(409, "Ce compte n'est pas vide : mettez d'abord son solde à zéro.");
    }
  }
  await prisma.$transaction(async (tx) => {
    if (served > 0) await tx.account.update({ where: { id }, data: { archivedAt: new Date() } });
    else await tx.account.delete({ where: { id } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "account",
      details: { name }
    });
  });
}
