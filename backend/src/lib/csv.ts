import type { Language } from "./i18n.js";

/** A number is an amount in cents. */
type Cell = string | number | Date | null;

/**
 * Excel expects the separators of its own language: in English "," between cells and "." for
 * decimals, in all of our other languages ";" and ",".
 */
export function toCsv(language: Language, rows: Cell[][]): string {
  const [delimiter, decimal] = language === "en" ? [",", "."] : [";", ","];

  function format(cell: Cell): string {
    if (cell === null) return "";
    if (typeof cell === "number") return (cell / 100).toFixed(2).replace(".", decimal);
    if (cell instanceof Date) return cell.toISOString().slice(0, 10);
    // A spreadsheet would run a text starting with one of these as a formula.
    return /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  }

  return rows
    .map((row) =>
      row
        .map(format)
        .map((text) => (/["\r\n;,]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text))
        .join(delimiter)
    )
    .join("\r\n");
}
