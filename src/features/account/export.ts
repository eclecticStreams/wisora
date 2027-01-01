import { collection, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { categoryLabel } from "@/config/categories";
import { toDateInput } from "@/features/finance/dates";
import { formatDecimal } from "@/features/finance/money";
import type { Account, Transaction } from "@/features/finance/types";

const COLLECTIONS = ["accounts", "transactions", "budgets", "savingsGoals", "habits", "habitLogs", "lifeGoals", "notes", "obstacles", "reviews", "recurring", "activities"] as const;

/** Spreadsheet apps run cells starting with = + - @ as formulas. Neutralise them, then quote. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function transactionsToCsv(txs: Transaction[], accounts: Account[], tz: string): string {
  const name = (id?: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const head = ["Date", "Type", "Amount", "Currency", "Account", "To account", "Category", "Description", "Notes"];
  const rows = [...txs].sort((a, b) => a.occurredAt - b.occurredAt).map((t) => [
    toDateInput(t.occurredAt, tz), t.type, formatDecimal(t.amountMinor, t.currency), t.currency, name(t.accountId), name(t.destinationAccountId),
    t.type === "transfer" ? "" : categoryLabel(t.categoryId), t.description, t.notes,
  ]);
  return [head, ...rows].map((r) => r.map((c) => csvCell(String(c))).join(",")).join("\r\n");
}

/** Reads everything the user owns (from the server, or the device cache when offline). */
export async function loadAllData(uid: string) {
  const out: Record<string, unknown[]> = {};
  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(getDb(), "users", uid, name));
    out[name] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  }
  return out;
}

export async function exportJson(uid: string, profile: object): Promise<string> {
  const data = await loadAllData(uid);
  return JSON.stringify({
    app: "Wisora", formatVersion: 1, exportedAt: new Date().toISOString(),
    note: "Money amounts (amountMinor, openingBalanceMinor, targetMinor) are integers in minor units, for example kobo for NGN. Times are epoch milliseconds; habit dates are YYYY-MM-DD.",
    profile, ...data,
  }, null, 2);
}

export function download(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
