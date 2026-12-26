import type { Foyer, User } from "@prisma/client";
import type { Email } from "../../lib/emailLayout.js";
import { emailSender } from "../../lib/emailSender.js";
import { FRONTEND_ORIGIN } from "../../lib/frontendOrigin.js";
import { HttpError } from "../../lib/httpError.js";
import {
  formatAmount,
  formatDay,
  toLanguage,
  translate,
  type MessageKey,
  type MessageParams
} from "../../lib/i18n.js";
import { prisma } from "../../lib/prisma.js";
import { today } from "../../lib/today.js";
import { computeAlerts } from "../alerts/alerts.service.js";
import { listBudgets } from "../budgets/budgets.service.js";
import { foyerCategories } from "../categories/categories.service.js";
import { computeMonthlyOverview } from "../dashboard/dashboard.service.js";
import { captureFailure } from "../observability/signalements.service.js";
import { push } from "./push.service.js";

/** Nobody is woken up by an email about their budget. */
const EARLIEST_HOUR = 8;
/** A server that was down on the first day still sends the weekly or monthly email. */
const LAST_WEEKDAY = 2; // Wednesday, 0 being Monday
const LAST_DAY_OF_MONTH = 5;

/** Everything needed to write to one member about one of their foyers. */
function writeTo(user: User, foyer: Foyer) {
  const language = toLanguage(user.language);
  const t = (key: MessageKey, params: MessageParams = {}) =>
    translate(language, key, { foyer: foyer.name, ...params });
  const pathOf = (path: string) => `/foyers/${foyer.id}/${path}`;
  const page = (path: string) => FRONTEND_ORIGIN + pathOf(path);

  return {
    language,
    t,
    amount: (cents: number, options?: Intl.NumberFormatOptions) =>
      formatAmount(language, foyer.currency, cents, options),
    /**
     * Sends what `build` makes of the keys never emailed to this member yet, if any. They are
     * marked as sent beforehand: two runs that overlap never send the same email twice.
     */
    async sendOnce(
      keys: string[],
      build: (
        newKeys: string[]
      ) => Pick<Email, "subject" | "body"> & { action: string; path: string }
    ) {
      const claimed = await prisma.sentNotification.createManyAndReturn({
        data: keys.map((key) => ({ userId: user.id, key: `${foyer.id}:${key}` })),
        skipDuplicates: true
      });
      if (claimed.length === 0) return;
      const { subject, body, action, path } = build(
        claimed.map(({ key }) => key.slice(foyer.id.length + 1))
      );
      try {
        await emailSender.send(user.email, {
          language,
          subject,
          body,
          action: { label: action, url: page(path) },
          footer: {
            text: t("Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres."),
            link: { label: t("Modifier mes notifications"), url: page("settings#notifications") }
          }
        });
      } catch (err) {
        await prisma.sentNotification.deleteMany({
          where: { userId: user.id, key: { in: claimed.map(({ key }) => key) } }
        });
        throw err;
      }
      // The subject alone: it holds no amount, and a locked screen is anyone's to read (038).
      await push({ userId: user.id }, { title: subject, path: pathOf(path) });
    }
  };
}

type Writer = ReturnType<typeof writeTo>;

async function sendAlerts(foyer: Foyer, { language, t, sendOnce }: Writer) {
  const { alerts, upcoming } = await computeAlerts(foyer.id, language);
  const all = [...alerts, ...upcoming.flatMap(({ alert }) => alert ?? [])];
  await sendOnce(
    all.map(({ key }) => key),
    (newKeys) => ({
      subject: t(
        "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention",
        { count: newKeys.length }
      ),
      body: all.filter(({ key }) => newKeys.includes(key)).map(({ label }) => label),
      action: t("Voir le tableau de bord"),
      path: "dashboard"
    })
  );
}

async function sendUpcoming(foyer: Foyer, writer: Writer, monday: Date) {
  const { language, t, amount, sendOnce } = writer;
  const { upcoming } = await computeAlerts(foyer.id, language);
  if (upcoming.length === 0) return;
  await sendOnce([`upcoming:${monday.toISOString().slice(0, 10)}`], () => ({
    subject: t("{foyer} : vos échéances de la semaine"),
    body: [
      t("Voici ce qui est prévu dans les 7 prochains jours."),
      upcoming.map(({ label, date, type, amountCents, effectCents }) => ({
        label: `${label} (${formatDay(language, new Date(date))})`,
        value:
          type === "transfer" ? amount(amountCents) : amount(effectCents, { signDisplay: "always" })
      })),
      ...upcoming.flatMap(({ alert }) => alert?.label ?? [])
    ],
    action: t("Voir les récurrences"),
    path: "recurring-rules"
  }));
}

async function sendMonthlySummary(foyer: Foyer, writer: Writer, monthStart: Date) {
  const { language, t, amount, sendOnce } = writer;
  const month = monthStart.toISOString().slice(0, 7);
  const overview = await computeMonthlyOverview(foyer.id, month);
  if (overview.recordedIncomeCents === 0 && overview.recordedExpenseCents === 0) return;

  const largest = (await listBudgets(foyer.id, month))
    .filter(({ spentCents }) => spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents)
    .slice(0, 3);
  const categories = await foyerCategories(foyer.id);
  await sendOnce([`monthly:${month}`], () => ({
    subject: t("{foyer} : votre bilan de {month}", {
      month: formatDay(language, monthStart, { month: "long", year: "numeric" })
    }),
    body: [
      [
        { label: t("Revenus"), value: amount(overview.recordedIncomeCents) },
        { label: t("Dépenses"), value: amount(overview.recordedExpenseCents) },
        { label: t("Solde à la fin du mois"), value: amount(overview.endOfMonthBalanceCents) }
      ],
      ...(largest.length > 0
        ? [
            t("Vos plus grosses dépenses :"),
            largest.map(({ category, spentCents }) => ({
              label: categories.label(language, category),
              value: amount(spentCents)
            }))
          ]
        : [])
    ],
    action: t("Voir le tableau de bord"),
    path: `dashboard?month=${month}`
  }));
}

/** Sends each member the emails they asked for and have not received yet: run it at any time. */
export async function sendDueNotifications() {
  if (new Date().getHours() < EARLIEST_HOUR) return;

  const day = today();
  const weekday = (day.getUTCDay() + 6) % 7;
  const monday = new Date(day);
  monday.setUTCDate(day.getUTCDate() - weekday);
  const previousMonth = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() - 1, 1));

  const memberships = await prisma.foyerMembership.findMany({
    where: {
      user: { OR: [{ notifyUpcoming: true }, { notifyAlerts: true }, { notifyMonthly: true }] }
    },
    include: { user: true, foyer: true }
  });
  for (const { user, foyer } of memberships) {
    const writer = writeTo(user, foyer);
    try {
      if (user.notifyAlerts) await sendAlerts(foyer, writer);
      if (user.notifyUpcoming && weekday <= LAST_WEEKDAY) {
        await sendUpcoming(foyer, writer, monday);
      }
      if (user.notifyMonthly && day.getUTCDate() <= LAST_DAY_OF_MONTH) {
        await sendMonthlySummary(foyer, writer, previousMonth);
      }
    } catch (err) {
      await captureFailure("notifications.sendDue", err, foyer.id);
    }
  }
}

/** Sends an email that someone is waiting for: a failure is recorded, then explained to them. */
export async function sendNow(operation: string, to: string, email: Email, foyerId?: string) {
  try {
    await emailSender.send(to, email);
  } catch (err) {
    await captureFailure(operation, err, foyerId);
    throw new HttpError(502, "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.");
  }
}

/** Lets a member check that Finéa's emails reach them. */
export async function sendTestEmail(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const language = toLanguage(user.language);
  await sendNow("notifications.sendTest", user.email, {
    language,
    subject: translate(language, "Les e-mails de Finéa vous parviennent bien"),
    body: [
      translate(language, "Vous recevrez à cette adresse les notifications que vous avez choisies.")
    ],
    action: { label: translate(language, "Ouvrir Finéa"), url: FRONTEND_ORIGIN }
  });
}

/** The first notification of a device shows that the next ones will reach it (038). */
export async function confirmDevice(userId: string, endpoint: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const title = translate(
    toLanguage(user.language),
    "Les notifications de Finéa arrivent bien sur cet appareil"
  );
  await push({ userId, endpoint }, { title, path: "/" });
}
