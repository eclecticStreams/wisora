import { zonedToEpoch } from "@/features/finance/dates";
import type { Transaction } from "@/features/finance/types";
import { addDays, addMonths, daysInMonth, monthStartKey, type DateKey } from "@/features/habits/keys";
import type { Recurring } from "./types";

/** Deterministic id for the transaction an occurrence becomes, so recording it twice can only overwrite the same record. */
export const recurringTxId = (recurringId: string, date: DateKey) => `rec_${recurringId}_${date}`;

/** All occurrence dates from the start up to `upTo` (and the end date). Month-end days clamp: the 31st becomes the 30th or 28th. */
export function occurrenceDates(r: Pick<Recurring, "frequency" | "startDate" | "endDate">, upTo: DateKey, max = 600): DateKey[] {
  const out: DateKey[] = [];
  const end = r.endDate && r.endDate < upTo ? r.endDate : upTo;
  const day = Number(r.startDate.slice(8));
  for (let k = 0; k < max; k++) {
    let d: DateKey;
    if (r.frequency === "weekly") d = addDays(r.startDate, 7 * k);
    else { const m = addMonths(monthStartKey(r.startDate), k * (r.frequency === "yearly" ? 12 : 1)); d = m.slice(0, 8) + String(Math.min(day, daysInMonth(m))).padStart(2, "0"); }
    if (d > end) break;
    out.push(d);
  }
  return out;
}

/** Occurrences that have come due and are neither recorded nor skipped. Paused items have none. */
export function dueOccurrences(r: Recurring, recordedIds: Set<string>, today: DateKey): DateKey[] {
  if (!r.active) return [];
  return occurrenceDates(r, today).filter((d) => (!r.skipThrough || d > r.skipThrough) && !recordedIds.has(recurringTxId(r.id, d)));
}

export function nextOccurrence(r: Recurring, today: DateKey): DateKey | null {
  if (!r.active) return null;
  return occurrenceDates(r, addDays(today, 800)).find((d) => d > today) ?? null;
}

export function buildRecord(r: Recurring, date: DateKey, uid: string, tz: string, now: number): Transaction {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return {
    id: recurringTxId(r.id, date), ownerId: uid, type: r.type, amountMinor: r.amountMinor, currency: r.currency, accountId: r.accountId,
    occurredAt: zonedToEpoch(y, m, d, tz, 12), description: r.description, notes: r.notes, status: "posted", createdAt: now, updatedAt: now,
    ...(r.type === "transfer" && r.destinationAccountId ? { destinationAccountId: r.destinationAccountId } : {}),
    ...(r.type !== "transfer" && r.categoryId ? { categoryId: r.categoryId } : {}),
  };
}
