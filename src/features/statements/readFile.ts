import { parseCsv } from "./csv";

export const MAX_BYTES = 5 * 1024 * 1024;
export class UnsupportedFile extends Error {}

/** Reads a statement file in the browser into a grid of strings. The file is never uploaded or stored. */
export async function readStatementFile(file: File): Promise<string[][]> {
  if (file.size > MAX_BYTES) throw new UnsupportedFile("That file is larger than 5 MB. Export a shorter date range from your bank and try again.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) throw new UnsupportedFile("PDF statements can't be read yet, because their layouts vary too much to extract reliably. In your bank app or website, download the statement as CSV or Excel (.xlsx) instead.");
  if (name.endsWith(".xls")) throw new UnsupportedFile("Older .xls files aren't supported. Open it in Excel or Google Sheets and save it as .xlsx or .csv.");
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const rows = await readSheet(file); // first worksheet
    return rows.map((r) => r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : typeof c === "number" ? String(Number(c.toFixed(2))) : String(c).trim())));
  }
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type.startsWith("text/")) return parseCsv(await file.text());
  throw new UnsupportedFile("Unsupported file type. Use a CSV or Excel (.xlsx) statement.");
}
