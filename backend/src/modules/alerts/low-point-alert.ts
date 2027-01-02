import { formatDay, translate, type Language } from "../../lib/i18n.js";
import type { computeDailyProjection } from "../dashboard/daily-projection.js";
import type { Alert } from "./alerts.service.js";

/** Tells that the balance will go below what the foyer chose, even if the month ends well (047). */
export function lowPointAlert(
  { overview, days, lastOfMonth, lowPoint }: Awaited<ReturnType<typeof computeDailyProjection>>,
  thresholdCents: number,
  /** About the end of the month, if there is one. */
  monthEndAlert: Alert | undefined,
  language: Language,
  amount: (cents: number) => string
): Alert | null {
  if (lowPoint.amountCents >= thresholdCents) return null;

  const isNegativeNow = overview.currentBalanceCents < 0;
  const firstCertain = isNegativeNow
    ? days[0].date
    : days.find(({ certainCents }) => certainCents < 0)?.date;
  const severity = firstCertain ? "danger" : "warning";

  // The end-of-month alert already says it when the balance does not move from today's, or when
  // nothing but everyday spending lowers it after the last day of the month.
  const certainAtLowest = days.find(({ date }) => date === lowPoint.date)!.certainCents;
  const staysAsToday =
    !lowPoint.projected && lastOfMonth.balanceCents === overview.currentBalanceCents;
  if (
    monthEndAlert &&
    (monthEndAlert.severity === "danger" || severity === "warning") &&
    (staysAsToday ||
      (lowPoint.date >= lastOfMonth.date && certainAtLowest >= lastOfMonth.certainCents))
  ) {
    return null;
  }

  const day = (date: string) => formatDay(language, new Date(date));
  const values = {
    amount: amount(lowPoint.amountCents),
    date: day(lowPoint.date),
    threshold: amount(thresholdCents)
  };
  // Three keys: a member who asked for emails hears about each situation once a month (FR-015).
  const situation = firstCertain ? "certain" : lowPoint.amountCents < 0 ? "estimated" : "threshold";
  const label = () => {
    if (isNegativeNow) {
      return lowPoint.projected
        ? translate(
            language,
            "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.",
            values
          )
        : translate(language, "Votre solde est négatif aujourd'hui : {amount}.", values);
    }
    if (firstCertain) {
      return firstCertain < lowPoint.date
        ? translate(
            language,
            "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.",
            { ...values, first: day(firstCertain) }
          )
        : translate(language, "Votre solde devrait descendre à {amount} le {date}.", values);
    }
    if (lowPoint.amountCents < 0) {
      return translate(
        language,
        "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.",
        values
      );
    }
    return lowPoint.projected
      ? translate(
          language,
          "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.",
          values
        )
      : translate(
          language,
          "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.",
          values
        );
  };
  return { key: `low:${overview.month}:${situation}`, severity, label: label() };
}
