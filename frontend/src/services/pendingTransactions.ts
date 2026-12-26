import { createStore } from "../lib/store.js";
import { ApiError } from "./apiClient.js";
import { transactionsApi, type TransactionInput } from "./transactionsApi.js";

/** An entry made offline, kept on this device until its foyer has it. */
export interface PendingTransaction {
  id: string;
  userId: string;
  foyerId: string;
  input: TransactionInput;
  /** Why the server refused it, if it did. */
  error?: string;
}

const STORAGE_KEY = "finea-pending-transactions";
const read = (): PendingTransaction[] =>
  JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as PendingTransaction[];

export const pendingTransactions = createStore(read());
/** Grows whenever entries reach the server, for the pages that must then refresh. */
export const sentTransactions = createStore(0);

// Another tab adds and sends entries too.
window.addEventListener("storage", ({ key }) => {
  if (key === STORAGE_KEY) pendingTransactions.set(read());
});

function update(change: (entries: PendingTransaction[]) => PendingTransaction[]) {
  const next = change(read());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  pendingTransactions.set(next);
}

/** Resolves to false when the server cannot be reached and the entry waits on this device. */
export async function recordTransaction(userId: string, foyerId: string, input: TransactionInput) {
  // Chosen here, so that the server recognises an entry whose answer got lost.
  // shortcut: undefined without HTTPS, where entries are not kept; the app does not open offline there.
  const id = crypto.randomUUID?.() as string | undefined;
  try {
    await transactionsApi.record(foyerId, { ...input, id });
    return true;
  } catch (err) {
    if (!id || !(err instanceof ApiError) || err.status !== 0) throw err;
    update((entries) => [...entries, { id, userId, foyerId, input }]);
    return false;
  }
}

export function discardPending(id: string) {
  update((entries) => entries.filter((entry) => entry.id !== id));
}

/** Sends this member's entries, and only theirs. Resolves to the number sent. */
export async function sendPending(userId: string) {
  let sent = 0;
  for (const { id, foyerId, input } of read().filter((e) => e.userId === userId && !e.error)) {
    try {
      await transactionsApi.record(foyerId, { ...input, id });
      discardPending(id);
      sent++;
    } catch (err) {
      const refused = err instanceof ApiError && [400, 403, 404].includes(err.status);
      // Anything else may pass later: no connection, a server restarting, an ended session.
      if (!refused) break;
      update((entries) => entries.map((e) => (e.id === id ? { ...e, error: err.message } : e)));
    }
  }
  if (sent > 0) sentTransactions.set(sentTransactions.get() + sent);
  return sent;
}
