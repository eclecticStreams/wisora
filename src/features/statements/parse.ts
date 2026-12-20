import { isDateKey, type DateKey } from "@/features/habits/keys";
import { MoneyError, parseToMinor, type CurrencyCode } from "@/features/finance/money";

export type DateFormat = "dmy" | "mdy" | "ymd";
export interface ColumnMap { date: number; description: number; debit: number; credit: number; amount: number; balance: number }
export interface StatementRow { index: number; date: DateKey; description: string; amountMinor: number; direction: "in" | "out"; balanceMinor: number | null }
export interface SkippedRow { index: number; reason: string }

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Header row = first row (within 40) that names a date column and at least one money column. */
export function detectHeader(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const cells = rows[i]!.map((c) => c.toLowerCase());
    if (cells.filter(Boolean).length < 3) continue;
    const hasDate = cells.some((c) => /\bdate\b/.test(c));
    const hasMoney = cells.some((c) => /(debit|credit|amount|withdraw|deposit|money (in|out)|paid (in|out)|\bdr\b|\bcr\b)/.test(c));
    if (hasDate && hasMoney) return i;
  }
  return -1;
}

export function detectColumns(header: string[]): ColumnMap {
  const h = header.map((c) => c.toLowerCase().trim());
  const find = (re: RegExp, not?: RegExp) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
  let date = find(/\bdate\b/, /value|valu/); if (date < 0) date = find(/\bdate\b/);
  let description = find(/(description|narration|details?|particulars|remarks?|memo|payee)/); if (description < 0) description = find(/reference|ref\b/);
  const debit = find(/(debit|withdraw|money out|paid out|\bdr\b|outflow)/);
  const credit = find(/(credit|deposit|money in|paid in|\bcr\b|inflow)/);
  const amount = find(/amount|^value$/, /(debit|credit|balance|withdraw|deposit)/);
  const balance = find(/balance/);
  return { date, description, debit, credit, amount, balance };
}

export const columnsUsable = (m: ColumnMap) => m.date >= 0 && (m.amount >= 0 || m.debit >= 0 || m.credit >= 0);

/** Signed minor units (negative = money out) or null. Never uses floating point. */
export function parseAmountMinor(raw: string, currency: CurrencyCode): number | null {
  let t = raw.trim();
  if (!t || t === "-" || t === "--") return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  const suffix = /\s*(dr|cr)\.?$/i.exec(t);
  if (suffix) { if (suffix[1]!.toLowerCase() === "dr") neg = true; t = t.slice(0, suffix.index); }
  t = t.replace(/[₦$£€]|ngn|usd|gbp|eur|ghs|kes|zar/gi, "").replace(/[\s,_]/g, "");
  if (t.startsWith("+")) t = t.slice(1);
  if (t.startsWith("-")) { neg = true; t = t.slice(1); }
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  if (t.includes(".")) t = t.replace(/0+$/, "").replace(/\.$/, ""); // "1500.00" or "12.50" -> no trailing zeros
  try { const v = parseToMinor(t, currency); return neg ? -v : v; } catch (e) { if (e instanceof MoneyError) return null; throw e; }
}

const mk = (y: number, m: number, d: number): DateKey | null => {
  const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return y >= 1990 && y <= 2100 && isDateKey(key) ? key : null;
};
const year = (s: string) => (s.length === 2 ? 2000 + Number(s) : Number(s));

export function parseDate(raw: string, fmt: DateFormat): DateKey | null {
  const t = raw.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  if (m) return mk(+m[1]!, +m[2]!, +m[3]!);
  m = /^(\d{1,2})[-/. ]([A-Za-z]{3,9})[-/. ,]*(\d{2,4})/.exec(t);
  if (m) { const mi = MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase()); return mi < 0 ? null : mk(year(m[3]!), mi + 1, +m[1]!); }
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(t);
  if (m) { const [a, b] = [+m[1]!, +m[2]!]; return fmt === "mdy" ? mk(year(m[3]!), a, b) : mk(year(m[3]!), b, a); }
  return null;
}

/** Looks at the date column to decide day-first or month-first. `ambiguous` = every sample was valid both ways. */
export function detectDateFormat(samples: string[]): { format: DateFormat; ambiguous: boolean } {
  let sawNumeric = false;
  for (const s of samples) {
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s.trim())) return { format: "ymd", ambiguous: false };
    const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s.trim());
    if (!m) continue;
    sawNumeric = true;
    if (+m[1]! > 12) return { format: "dmy", ambiguous: false };
    if (+m[2]! > 12) return { format: "mdy", ambiguous: false };
  }
  return { format: "dmy", ambiguous: sawNumeric };
}

export function extractRows(rows: string[][], headerIdx: number, map: ColumnMap, currency: CurrencyCode, fmt: DateFormat): { rows: StatementRow[]; skipped: SkippedRow[] } {
  const out: StatementRow[] = [], skipped: SkippedRow[] = [];
  const cell = (r: string[], i: number) => (i >= 0 ? r[i] ?? "" : "");
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i]!;
    if (r.every((c) => !c.trim())) continue;
    const date = parseDate(cell(r, map.date), fmt);
    if (!date) { skipped.push({ index: i + 1, reason: "No readable date (likely a total, note or page break)" }); continue; }
    let signed: number | null = null;
    if (map.debit >= 0 || map.credit >= 0) {
      const d = parseAmountMinor(cell(r, map.debit), currency), c = parseAmountMinor(cell(r, map.credit), currency);
      if (d !== null || c !== null) signed = (c !== null ? Math.abs(c) : 0) - (d !== null ? Math.abs(d) : 0);
    } else signed = parseAmountMinor(cell(r, map.amount), currency);
    if (signed === null) { skipped.push({ index: i + 1, reason: "Amount not understood" }); continue; }
    if (signed === 0) { skipped.push({ index: i + 1, reason: "Zero amount" }); continue; }
    out.push({ index: i + 1, date, description: cell(r, map.description).replace(/\s+/g, " ").trim(), amountMinor: Math.abs(signed), direction: signed > 0 ? "in" : "out", balanceMinor: map.balance >= 0 ? parseAmountMinor(cell(r, map.balance), currency) : null });
  }
  return { rows: out, skipped };
}
