import type { ComponentProps } from "react";
import { recordTransaction, sentTransactions } from "../services/pendingTransactions.js";
import { recurringRulesApi } from "../services/recurringRulesApi.js";
import type { TransactionInput } from "../services/transactionsApi.js";
import { formatDate, isoDay } from "../lib/dates.js";
import { useFoyer } from "./AppLayout.js";
import Modal from "./Modal.js";
import TransactionForm, { type Recurrence } from "./TransactionForm.js";
import { toast } from "./Toaster.js";
import { t } from "../lib/i18n.js";

interface Props
  extends
    Pick<ComponentProps<typeof TransactionForm>, "initial" | "defaultType">,
    Pick<ComponentProps<typeof Modal>, "open" | "title" | "onClose"> {}

/** Adds a transaction from any page; those that listen to `sentTransactions` then refresh. */
export default function RecordDialog({ open, title, onClose, ...form }: Props) {
  const { me, foyer } = useFoyer();

  async function record({ date, ...input }: TransactionInput, recurrence?: Recurrence) {
    let message = t("Transaction enregistrée");
    if (recurrence) {
      await recurringRulesApi.create(foyer.id, { ...input, ...recurrence, startDate: date });
      // It only shows among the transactions once it falls due.
      if (date > isoDay()) {
        message = t("Récurrence enregistrée. Première échéance le {date}.", {
          date: formatDate(date)
        });
      }
    } else if (!(await recordTransaction(me.id, foyer.id, { ...input, date }))) {
      onClose();
      return toast(t("Transaction gardée sur cet appareil en attendant la connexion"));
    }
    onClose();
    toast(message);
    sentTransactions.set(sentTransactions.get() + 1);
  }

  return (
    <Modal open={open} title={title} onClose={onClose} wide>
      <TransactionForm {...form} recurrence="optional" onSubmit={record} onCancel={onClose} />
    </Modal>
  );
}
