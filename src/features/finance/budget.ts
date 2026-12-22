import { addMinor, subMinor } from "./money";
import { monthBounds, periodRange } from "./dates";
import type { TransactionRecord } from "./ledger";
import type { Budget } from "./types";

export type BudgetState = "ok" | "warning" | "over";
export interface BudgetProgress {
  from: number; to: number; spentMinor: number; remainingMinor: number; percent: number; state: BudgetState;
}

const bounds = (b: Budget, at: number, tz: string): [number, number] =>
  b.period === "weekly" ? periodRange("week", at, tz) : monthBounds(at, tz);

/** Window a budget applies to: the calendar month or Monday-to-Sunday week containing `now` (in the user's timezone), or the fixed custom dates. */
export function budgetWindow(b: Budget, now: number, tz: string): [number, number] {
  if (b.period === "custom" && b.startAt !== null && b.endAt !== null) return [b.startAt, b.endAt];
  return bounds(b, now, tz);
}

/** Spent counts only posted expenses in the budget's currency, window and category. Transfers and income never count. */
function spentIn(b: Budget, txs: TransactionRecord[], from: number, to: number): number {
  let spent = 0;
  for (const t of txs) {
    if ((t.status ?? "posted") !== "posted" || t.type !== "expense" || t.currency !== b.currency) continue;
    if (t.occurredAt < from || t.occurredAt >= to) continue;
    if (b.categoryId && t.categoryId !== b.categoryId) continue;
    spent = addMinor(spent, t.amountMinor);
  }
  return spent;
}
const stateOf = (b: Budget, spent: number, percent: number): BudgetState => (spent > b.amountMinor ? "over" : percent >= b.warnPct ? "warning" : "ok");
const pct = (b: Budget, spent: number) => (b.amountMinor > 0 ? Math.floor((spent / b.amountMinor) * 100) : 0);

export function budgetProgress(b: Budget, txs: TransactionRecord[], now: number, tz: string): BudgetProgress {
  const [from, to] = budgetWindow(b, now, tz);
  const spent = spentIn(b, txs, from, to);
  const percent = pct(b, spent);
  return { from, to, spentMinor: spent, remainingMinor: subMinor(b.amountMinor, spent), percent, state: stateOf(b, spent, percent) };
}

export interface BudgetPeriodResult { from: number; to: number; spentMinor: number; percent: number; state: BudgetState }

/**
 * Completed periods before the current one, newest first, for monthly and weekly budgets, starting no earlier
 * than the period in which the budget was created. Each is judged against the budget's CURRENT amount: the
 * app does not keep a record of past amounts, so a budget changed since then is compared on today's terms.
 */
export function budgetHistory(b: Budget, txs: TransactionRecord[], now: number, tz: string, count = 6): BudgetPeriodResult[] {
  if (b.period === "custom") return [];
  const out: BudgetPeriodResult[] = [];
  let [cursor] = bounds(b, now, tz);
  for (let i = 0; i < count; i++) {
    const [from, to] = bounds(b, cursor - 1, tz);
    if (to <= b.createdAt) break;
    const spent = spentIn(b, txs, from, to), percent = pct(b, spent);
    out.push({ from, to, spentMinor: spent, percent, state: stateOf(b, spent, percent) });
    cursor = from;
  }
  return out;
}
