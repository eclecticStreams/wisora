import { zonedToEpoch } from "@/features/finance/dates";
import { toDateInput } from "@/features/finance/dates";
import { validateTransaction } from "@/features/finance/ledger";
import type { Account, Transaction } from "@/features/finance/types";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/config/categories";
import type { AnalysedRow } from "./analyze";

/**
 * Deterministic id per statement line: SHA-256 of account + date + direction + amount + description + the
 * line's position among identical lines. Re-importing the same file produces the same ids, so it can be
 * detected (and, because writes overwrite by id, can never double-add).
 */
export async function assignIds(accountId: string, rows: AnalysedRow[]): Promise<Map<number, string>> {
  const seen = new Map<string, number>(), out = new Map<number, string>();
  for (const r of rows) {
    const base = [accountId, r.date, r.direction, r.amountMinor, r.description.trim().toLowerCase()].join("|");
    const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${base}|${n}`));
    out.set(r.index, "imp_" + [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join(""));
  }
  return out;
}

/** Rows that look like a record already in the account (same day, direction and amount), by row index. */
export function matchExisting(rows: AnalysedRow[], existing: Transaction[], accountId: string, tz: string): Set<number> {
  const keys = new Set(existing.filter((t) => t.accountId === accountId && t.type !== "transfer").map((t) => `${toDateInput(t.occurredAt, tz)}|${t.type === "income" ? "in" : "out"}|${t.amountMinor}`));
  return new Set(rows.filter((r) => keys.has(`${r.date}|${r.direction}|${r.amountMinor}`)).map((r) => r.index));
}

export function buildRecords(rows: AnalysedRow[], ids: Map<number, string>, account: Account, uid: string, importId: string, tz: string, now: number): { records: Transaction[]; errors: string[] } {
  const records: Transaction[] = [], errors: string[] = [];
  for (const r of rows) {
    const [y, m, d] = r.date.split("-").map(Number) as [number, number, number];
    const valid = (r.direction === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).some((c) => c.id === r.category);
    const t: Transaction = {
      id: ids.get(r.index)!, ownerId: uid, type: r.direction === "in" ? "income" : "expense", amountMinor: r.amountMinor, currency: account.currency,
      accountId: account.id, occurredAt: zonedToEpoch(y, m, d, tz, 12), description: r.description.slice(0, 200), notes: "", status: "posted", importId, createdAt: now, updatedAt: now,
      ...(valid && r.category ? { categoryId: r.category } : {}),
    };
    const v = validateTransaction(t, [account], uid);
    if (v.ok) records.push(t); else errors.push(`Row ${r.index}: ${v.errors[0]}`);
  }
  return { records, errors };
}
