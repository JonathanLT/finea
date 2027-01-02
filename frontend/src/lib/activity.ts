import type { ActivityEntry } from "../services/activityApi.js";
import { CATEGORY_LABELS } from "../services/transactionsApi.js";
import { currencyLabel, formatCents } from "./currency.js";
import { formatDate } from "./dates.js";
import { t } from "./i18n.js";

/** What happened, in one sentence that starts with who did it. */
export function describeActivity({ actorName, action, subject, details }: ActivityEntry): string {
  const params = {
    name: actorName,
    item:
      details.name ??
      details.fileName ??
      (details.note || (details.category ? CATEGORY_LABELS[details.category] : "")),
    amount: formatCents(details.amountCents ?? 0),
    count: details.count ?? 0
  };
  switch (subject) {
    case "transaction":
      if (action === "created") return t("{name} a ajouté la transaction « {item} »", params);
      if (action === "updated") return t("{name} a modifié la transaction « {item} »", params);
      return t("{name} a supprimé la transaction « {item} »", params);
    case "recurring_rule":
      if (details.skippedDate) {
        return t("{name} a sauté l'échéance du {date} de la récurrence « {item} »", {
          ...params,
          date: formatDate(details.skippedDate)
        });
      }
      if (details.restored)
        return t("{name} a rétabli les échéances de la récurrence « {item} »", params);
      if (details.active === false) return t("{name} a désactivé la récurrence « {item} »", params);
      if (details.active === true) return t("{name} a réactivé la récurrence « {item} »", params);
      if (action === "created") return t("{name} a ajouté la récurrence « {item} »", params);
      if (action === "updated") return t("{name} a modifié la récurrence « {item} »", params);
      return t("{name} a supprimé la récurrence « {item} »", params);
    case "savings_goal":
      if (details.entryType === "contribution")
        return t("{name} a versé {amount} sur l'objectif « {item} »", params);
      if (details.entryType === "withdrawal")
        return t("{name} a retiré {amount} de l'objectif « {item} »", params);
      if (action === "created") return t("{name} a créé l'objectif « {item} »", params);
      if (action === "updated") return t("{name} a modifié l'objectif « {item} »", params);
      return t("{name} a supprimé l'objectif « {item} »", params);
    case "budget":
      if (action === "deleted") return t("{name} a supprimé le budget « {item} »", params);
      if (details.carryOver) {
        return t(
          "{name} a fixé le budget « {item} » à {amount} par mois, avec report du reste",
          params
        );
      }
      return t("{name} a fixé le budget « {item} » à {amount} par mois", params);
    case "member":
      if (action === "invited") return t("{name} a invité {item}", params);
      if (action === "joined") return t("{name} a rejoint le foyer", params);
      if (action === "left") return t("{name} a quitté le foyer", params);
      if (action === "removed") return t("{name} a retiré {item} du foyer", params);
      return t("{name} a nommé {item} administrateur", params);
    case "import":
      if (action === "import_undone") return t("{name} a annulé l'import « {item} »", params);
      return t(
        "{name} a importé {count} transaction depuis « {item} »|{name} a importé {count} transactions depuis « {item} »",
        params
      );
    case "foyer":
      if (details.reset) return t("{name} a remis le foyer à zéro", params);
      if (details.currency) {
        return t("{name} a choisi une nouvelle devise : {item}", {
          ...params,
          item: currencyLabel(details.currency)
        });
      }
      if (details.thresholdCents !== undefined) {
        return t("{name} a fixé le seuil d'alerte du foyer à {amount}", {
          ...params,
          amount: formatCents(details.thresholdCents)
        });
      }
      if (details.amountCents !== undefined)
        return t("{name} a ajusté le solde du foyer à {amount}", params);
      return t("{name} a renommé le foyer « {item} »", params);
    case "receipt":
      if (action === "created") return t("{name} a joint un justificatif à « {item} »", params);
      if (action === "updated") return t("{name} a remplacé le justificatif de « {item} »", params);
      return t("{name} a supprimé le justificatif de « {item} »", params);
    case "category":
      if (action === "created") return t("{name} a ajouté la catégorie « {item} »", params);
      if (action === "updated") return t("{name} a renommé une catégorie en « {item} »", params);
      return t("{name} a supprimé la catégorie « {item} »", params);
    case "account":
      if (details.amountCents !== undefined)
        return t("{name} a ajusté le solde du compte « {item} » à {amount}", params);
      if (action === "created") return t("{name} a ajouté le compte « {item} »", params);
      if (action === "updated") return t("{name} a renommé un compte en « {item} »", params);
      return t("{name} a supprimé le compte « {item} »", params);
  }
}

/** The amount, category and date that tell one transaction or recurring movement from another. */
export function activityDetail({ subject, details }: ActivityEntry): string | null {
  if (!["transaction", "recurring_rule", "receipt"].includes(subject)) return null;
  return [
    formatCents(details.amountCents!),
    CATEGORY_LABELS[details.category!],
    ...(details.date ? [formatDate(details.date)] : [])
  ].join(", ");
}
