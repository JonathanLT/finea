import { isoDay } from "../lib/dates.js";
import { apiClient } from "./apiClient.js";

export type ExportKind = "transactions" | "recurring-rules" | "savings-goals" | "template";

export const exportsApi = {
  /** Saves the file on the device, as if its link had been followed. */
  async download(
    foyerId: string,
    kind: ExportKind,
    period: { dateFrom?: string; dateTo?: string } = {}
  ) {
    const params = new URLSearchParams(Object.entries(period).filter(([, date]) => date));
    const file = await apiClient.getFile(`/foyers/${foyerId}/exports/${kind}?${params}`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `finea-${kind}-${isoDay()}.csv`;
    link.click();
    // Not at once: some browsers only read the file after the click.
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }
};
