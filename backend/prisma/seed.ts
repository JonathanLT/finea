/** Demo household for local use: `npm run seed`. Dates are relative to today, so every screen has data. */
import type { RecurringFrequency, TransactionType } from "@prisma/client";
import { prisma } from "../src/lib/prisma.js";
import "./local-only.js";
import { setBudget } from "../src/modules/budgets/budgets.service.js";
import { createFoyer } from "../src/modules/foyers/foyers.service.js";
import { createRecurringRule, setActive } from "../src/modules/recurring-rules/recurring-rules.service.js";
import { createGoal, recordEntry } from "../src/modules/savings-goals/savings-goals.service.js";

const now = new Date();
/** Day `day` of the month `monthsAgo` months before the current one. */
const on = (monthsAgo: number, day: number) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, day));
const daysFromNow = (days: number) => on(0, now.getUTCDate() + days);

// Fails here, before writing anything else, when the demo already exists.
const admin = await prisma.user.create({
  data: { googleId: "demo-admin", email: "admin@localhost", firstName: "Camille", lastName: "Martin" }
});
const demo = await prisma.user.create({
  data: { googleId: "demo-demo", email: "demo@localhost", firstName: "Thomas", lastName: "Martin" }
});

const foyer = await createFoyer(admin.id, "Famille Martin");
await prisma.foyerMembership.create({ data: { foyerId: foyer.id, userId: demo.id, role: "member" } });

type Rule = [string, TransactionType, string, number, RecurringFrequency, Date, string, Date?];
const rules: Rule[] = [
  [admin.id, "income", "salaire", 228000, "monthly", on(12, 1), "Salaire Camille"],
  [demo.id, "income", "salaire", 184000, "monthly", on(12, 3), "Salaire Thomas"],
  [admin.id, "income", "autres_revenus", 14852, "monthly", on(12, 5), "Allocations familiales"],
  [admin.id, "income", "autres_revenus", 9500, "monthly", on(12, 28), "Location du parking"],
  [admin.id, "expense", "logement", 138000, "monthly", on(12, 5), "Loyer"],
  [admin.id, "expense", "logement", 12400, "monthly", on(12, 12), "Électricité et gaz"],
  [demo.id, "expense", "abonnements", 6298, "monthly", on(12, 15), "Internet et mobiles"],
  [demo.id, "expense", "transport", 9080, "monthly", on(12, 1), "Abonnement transports"],
  [demo.id, "expense", "transport", 5840, "monthly", on(12, 10), "Assurance auto"],
  [admin.id, "expense", "sante", 7450, "monthly", on(12, 8), "Mutuelle"],
  [admin.id, "expense", "alimentation", 9600, "monthly", on(12, 25), "Cantine scolaire"],
  [demo.id, "expense", "abonnements", 1799, "monthly", on(12, 26), "Streaming vidéo"],
  [admin.id, "expense", "loisirs", 2800, "weekly", daysFromNow(-7 * 20 + 2), "Cours de piano"],
  [admin.id, "expense", "logement", 28600, "yearly", daysFromNow(4 - 365), "Assurance habitation"],
  // Already over: stays in the history without any upcoming occurrence.
  [demo.id, "expense", "transport", 18900, "monthly", on(12, 7), "Crédit voiture", on(3, 7)]
];
for (const [userId, type, category, amountCents, frequency, startDate, note, endDate] of rules) {
  await createRecurringRule(foyer.id, userId, { type, category, amountCents, frequency, startDate, endDate, note });
}
const gym = await createRecurringRule(foyer.id, demo.id, {
  type: "expense",
  category: "abonnements",
  amountCents: 2990,
  frequency: "monthly",
  startDate: on(6, 2),
  note: "Salle de sport"
});
await setActive(foyer.id, demo.id, gym.id, false, gym.version);

const everyMonth: [number, string, number, string, string][] = [
  [2, "alimentation", 11240, "Courses de la semaine", admin.id],
  [4, "transport", 6350, "Plein d'essence", demo.id],
  [6, "autre", 3890, "Coiffeur", admin.id],
  [8, "alimentation", 2480, "Marché", demo.id],
  [9, "alimentation", 12680, "Courses de la semaine", demo.id],
  [11, "loisirs", 3450, "Cinéma en famille", admin.id],
  [13, "sante", 2650, "Pharmacie", admin.id],
  [14, "alimentation", 5420, "Restaurant", demo.id],
  [16, "alimentation", 11890, "Courses de la semaine", admin.id],
  [19, "transport", 5980, "Plein d'essence", demo.id],
  [21, "shopping", 6240, "Vêtements des enfants", admin.id],
  [23, "alimentation", 13150, "Courses de la semaine", demo.id],
  [26, "loisirs", 2990, "Livres et jeux", admin.id]
];
const oneOffs: [Date, TransactionType, string, number, string, string][] = [
  [on(12, 1), "income", "autres_revenus", 250000, "Solde de départ", admin.id],
  [on(10, 17), "income", "autres_revenus", 12000, "Vente de la poussette", demo.id],
  [on(8, 12), "expense", "sante", 18000, "Dentiste", demo.id],
  [on(7, 24), "income", "autres_revenus", 41200, "Remboursement d'impôts", admin.id],
  [on(5, 9), "expense", "loisirs", 118000, "Location de vacances", admin.id],
  [on(5, 10), "expense", "transport", 26400, "Billets de train", demo.id],
  [on(4, 2), "expense", "autre", 23700, "Fournitures scolaires", admin.id],
  [on(3, 18), "expense", "transport", 46800, "Réparation de la voiture", demo.id],
  [on(2, 20), "income", "salaire", 90000, "Prime annuelle", demo.id],
  [on(0, 3), "expense", "shopping", 14500, "Cadeaux d'anniversaire", admin.id],
  // Recorded by hand every month: suggested as a recurring rule.
  ...[2, 1, 0].map((monthsAgo): (typeof oneOffs)[number] => [
    on(monthsAgo, Math.min(28, now.getUTCDate())), "expense", "abonnements", 1099, "Musique en ligne", demo.id
  ])
];
await prisma.transaction.createMany({
  data: [
    ...oneOffs.map(([date, type, category, amountCents, note, recordedByUserId]) => ({
      foyerId: foyer.id, recordedByUserId, type, category, amountCents, date, note
    })),
    ...Array.from({ length: 13 }, (_, monthsAgo) =>
      everyMonth.map(([day, category, cents, note, recordedByUserId], i) => ({
        foyerId: foyer.id,
        recordedByUserId,
        type: "expense" as const,
        category,
        // Fixed spread of ±20 %, so months differ but two seeds are identical.
        amountCents: Math.round(cents * (0.8 + ((monthsAgo * 7 + i * 3) % 11) * 0.04)),
        date: on(monthsAgo, day),
        note
      }))
    ).flat()
  ].filter((t) => t.date <= now)
});
// The latest ones are left to verify in the app.
await prisma.transaction.updateMany({
  where: { foyerId: foyer.id, date: { lt: daysFromNow(-10) } },
  data: { verified: true }
});

/** Same contribution on the 6th of each month, from `from` to `to` months ago. */
const monthly = (from: number, to: number, amountCents: number) =>
  Array.from({ length: from - to + 1 }, (_, i) => ({
    type: "contribution" as const, amountCents, date: on(from - i, 6), note: "Virement mensuel"
  }));
const goals = [
  { name: "Vacances en Italie", targetAmountCents: 350000, targetDate: on(-7, 1), entries: monthly(8, 1, 25000) },
  {
    name: "Fonds de sécurité",
    targetAmountCents: 600000,
    entries: [
      ...monthly(12, 1, 20000),
      { type: "withdrawal" as const, amountCents: 40000, date: on(3, 18), note: "Réparation de la voiture" }
    ]
  },
  { name: "Nouveau lave-linge", targetAmountCents: 60000, targetDate: on(-1, 15), entries: monthly(5, 2, 15000) },
  { name: "Vélo électrique", targetAmountCents: 180000, targetDate: on(1, 15), entries: monthly(10, 3, 15000) }
];
for (const { entries, ...input } of goals) {
  const goal = await createGoal(foyer.id, admin.id, input);
  for (const [i, entry] of entries.entries()) {
    await recordEntry(foyer.id, goal.id, i % 2 ? demo.id : admin.id, entry, goal.version + i);
  }
}

// One well under, one close to its limit, one over, for most days of the month.
await setBudget(foyer.id, admin.id, "alimentation", { amountCents: 60000, carryOver: false });
await setBudget(foyer.id, admin.id, "transport", { amountCents: 28000, carryOver: false });
await setBudget(foyer.id, admin.id, "loisirs", { amountCents: 14000, carryOver: false });
await setBudget(foyer.id, admin.id, "sante", { amountCents: 20000, carryOver: false });

await prisma.$disconnect();
