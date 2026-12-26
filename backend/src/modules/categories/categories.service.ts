import type { Category, TransactionType } from "@prisma/client";
import { fold } from "../../lib/fold.js";
import { HttpError } from "../../lib/httpError.js";
import { LANGUAGES, translate, type Language } from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { logActivity } from "../activity/activity.service.js";
import { CATEGORY_LABELS } from "../transactions/transactions.labels.js";
import {
  BUDGET_CATEGORIES,
  CATEGORIES_BY_TYPE,
  type BuiltInCategory
} from "../transactions/transactions.validation.js";

const BUILT_IN = Object.keys(CATEGORY_LABELS) as BuiltInCategory[];
// Found by its key or by its name in any language, whatever the case and accents.
const BUILT_IN_BY_NAME = new Map(
  BUILT_IN.flatMap((key) =>
    [key, ...LANGUAGES.map((language) => translate(language, CATEGORY_LABELS[key]))].map(
      (name) => [fold(name), key] as const
    )
  )
);

/** What can be asked about a foyer's categories: those of the app and its `own` (032). */
export function categoriesOf(own: Pick<Category, "id" | "type" | "name" | "archivedAt">[]) {
  const byId = new Map(own.map((category) => [category.id, category]));
  const matches = (type: TransactionType, category: string) =>
    byId.get(category)?.type === type ||
    (CATEGORIES_BY_TYPE[type] as readonly string[]).includes(category);
  return {
    matches,
    /** Every write goes through here: the database accepts any text. */
    assertMatches(type: TransactionType, category: string) {
      if (!matches(type, category)) {
        throw new HttpError(400, "Cette catégorie ne correspond pas au type choisi.");
      }
    },
    label: (language: Language, category: string): string =>
      byId.get(category)?.name ?? translate(language, CATEGORY_LABELS[category as BuiltInCategory]),
    /** Still offered to the members. */
    isActive: (category: string) => !byId.get(category)?.archivedAt,
    find: (text: string): string | undefined =>
      own.find(({ name }) => fold(name) === fold(text))?.id ?? BUILT_IN_BY_NAME.get(fold(text)),
    all: [...BUILT_IN, ...byId.keys()],
    /** Those that can have a budget. */
    budgeted: [
      ...BUDGET_CATEGORIES,
      ...own.filter((c) => c.type === "expense" && !c.archivedAt).map((c) => c.id)
    ]
  };
}
export type Categories = ReturnType<typeof categoriesOf>;

export async function foyerCategories(foyerId: string): Promise<Categories> {
  return categoriesOf(
    await prisma.category.findMany({ where: { foyerId }, orderBy: { createdAt: "asc" } })
  );
}

/** The other category of the foyer that already has this name, archived or not. */
async function namesake(foyerId: string, language: Language, name: string, exceptId?: string) {
  const own = await prisma.category.findMany({ where: { foyerId, id: { not: exceptId } } });
  const taken = BUILT_IN.some(
    (key) => fold(translate(language, CATEGORY_LABELS[key])) === fold(name)
  );
  const found = own.find((category) => fold(category.name) === fold(name));
  if (taken || (found && !found.archivedAt)) {
    throw new HttpError(409, "Cette catégorie existe déjà.");
  }
  return found;
}

async function findOwn(foyerId: string, id: string) {
  const category = await prisma.category.findFirst({ where: { id, foyerId, archivedAt: null } });
  if (!category) throw new HttpError(404, "Cette catégorie est introuvable dans ce foyer.");
  return category;
}

export async function createCategory(
  foyerId: string,
  actorUserId: string,
  { name, type }: { name: string; type: TransactionType },
  language: Language
) {
  const archived = await namesake(foyerId, language, name);
  await prisma.$transaction(async (tx) => {
    // Deleted earlier: it comes back with its past transactions.
    if (archived?.type === type) {
      await tx.category.update({ where: { id: archived.id }, data: { name, archivedAt: null } });
    } else {
      await tx.category.create({ data: { foyerId, name, type } });
    }
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "created",
      subject: "category",
      details: { name }
    });
  });
}

export async function renameCategory(
  foyerId: string,
  actorUserId: string,
  id: string,
  name: string,
  language: Language
) {
  await findOwn(foyerId, id);
  await namesake(foyerId, language, name, id);
  await prisma.$transaction(async (tx) => {
    await tx.category.update({ where: { id }, data: { name } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "updated",
      subject: "category",
      details: { name }
    });
  });
}

/** Hides it: what it already sorts keeps it, so that no total changes (032 FR-004). */
export async function deleteCategory(foyerId: string, actorUserId: string, id: string) {
  const { name } = await findOwn(foyerId, id);
  await prisma.$transaction(async (tx) => {
    await tx.category.update({ where: { id }, data: { archivedAt: new Date() } });
    await tx.categoryBudget.deleteMany({ where: { foyerId, category: id } });
    await logActivity(tx, {
      foyerId,
      actorUserId,
      action: "deleted",
      subject: "category",
      details: { name }
    });
  });
}
