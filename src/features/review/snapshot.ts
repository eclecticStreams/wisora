import { dateInputToStart } from "@/features/finance/dates";
import { summarisePeriod } from "@/features/finance/ledger";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor } from "@/features/finance/savings";
import type { Account, SavingsGoal, Transaction } from "@/features/finance/types";
import type { LifeGoal } from "@/features/goals/types";
import { addDays, addMonths, daysInMonth, monthStartKey, weekStart, type DateKey } from "@/features/habits/keys";
import { occurrences } from "@/features/habits/streaks";
import type { Habit, HabitLog } from "@/features/habits/types";
import type { ReviewKind } from "./types";

export const periodStart = (kind: ReviewKind, key: DateKey): DateKey => (kind === "week" ? weekStart(key) : kind === "month" ? monthStartKey(key) : key);
export function periodRange(kind: ReviewKind, start: DateKey): { from: DateKey; to: DateKey } {
  return { from: start, to: kind === "day" ? start : kind === "week" ? addDays(start, 6) : addDays(start, daysInMonth(start) - 1) };
}
export const shiftPeriod = (kind: ReviewKind, start: DateKey, n: number): DateKey => (kind === "day" ? addDays(start, n) : kind === "week" ? addDays(start, 7 * n) : addMonths(start, n));

export interface SnapshotInput {
  habits: Habit[]; logs: HabitLog[]; lifeGoals: LifeGoal[]; savings: SavingsGoal[]; transactions: Transaction[]; accounts: Account[];
  today: DateKey; timezone: string; currency: string;
}
export interface Snapshot {
  from: DateKey; to: DateKey; inFuture: boolean;
  money: { currency: string; incomeMinor: number; expenseMinor: number; netMinor: number; count: number } | null;
  habits: { id: string; name: string; done: number; scheduled: number; atMinimum: number; rate: number }[];
  goals: { id: string; name: string; entries: number; latest: number; unit: string }[];
  savings: { id: string; name: string; currency: string; contributedMinor: number }[];
}

/** Everything in the review's progress panel is read from the user's records for that period. */
export function snapshot(i: SnapshotInput, kind: ReviewKind, start: DateKey): Snapshot {
  const { from, to } = periodRange(kind, start);
  const habits: Snapshot["habits"] = [];
  for (const h of i.habits.filter((x) => x.status === "active" || x.startDate <= to)) {
    if (h.startDate > to) continue;
    const occ = occurrences(h, i.logs, i.today).filter((o) => !o.pending && o.key >= from && o.key <= to);
    if (!occ.length) continue;
    const done = occ.filter((o) => o.done).length;
    habits.push({ id: h.id, name: h.name, done, scheduled: occ.length, atMinimum: occ.filter((o) => o.done && o.level === "minimum").length, rate: Math.round((done / occ.length) * 100) });
  }
  const cur = i.accounts.some((a) => a.currency === i.currency) ? i.currency : i.accounts[0]?.currency;
  const a = dateInputToStart(from, i.timezone)!, b = dateInputToStart(addDays(to, 1), i.timezone)!;
  const inRange = i.transactions.filter((t) => t.occurredAt >= a && t.occurredAt < b);
  let money: Snapshot["money"] = null;
  if (cur) { const s = summarisePeriod(i.transactions, cur, a, b); const count = inRange.filter((t) => t.currency === cur && t.type !== "transfer").length; if (count) money = { currency: cur, incomeMinor: s.incomeMinor, expenseMinor: s.expenseMinor, netMinor: s.netMinor, count }; }
  const savings = i.savings.filter((s) => s.status === "active").map((s) => ({ id: s.id, name: s.name, currency: s.currency, contributedMinor: contributionsFor(s.id, inRange) })).filter((s) => s.contributedMinor > 0);
  const goals: Snapshot["goals"] = [];
  for (const g of i.lifeGoals.filter((x) => x.status !== "archived")) {
    const e = g.progress.filter((p) => p.date >= from && p.date <= to).sort((x, y) => x.date.localeCompare(y.date));
    if (e.length) goals.push({ id: g.id, name: g.name, entries: e.length, latest: e[e.length - 1]!.value, unit: g.unit });
  }
  return { from, to, inFuture: from > i.today, money, habits, goals, savings };
}

/** Rule-based suggestions that quote the user's own numbers. They are prompts to think, not instructions. */
export function recommend(s: Snapshot, i: SnapshotInput, kind: ReviewKind): string[] {
  const out: string[] = [];
  for (const h of s.habits) {
    if (h.scheduled >= 3 && h.rate < 50) out.push(`“${h.name}” was done ${h.done} of ${h.scheduled} times. A lighter version or fewer days might fit this stretch better.`);
    else if (h.scheduled >= 3 && h.rate >= 90) out.push(`“${h.name}” is going well: ${h.done} of ${h.scheduled}. Worth keeping exactly as it is.`);
  }
  if (s.money && s.money.netMinor < 0) out.push(`Recorded spending was ${formatMoney(-s.money.netMinor, s.money.currency)} more than recorded income in this period.`);
  if (!s.money && kind !== "day" && !s.inFuture && i.accounts.length) out.push("Nothing was recorded for money in this period. If you earned or spent, adding it will make this review accurate.");
  if (kind !== "day") for (const g of i.lifeGoals.filter((x) => x.status === "active" && x.targetValue)) if (!s.goals.some((x) => x.id === g.id)) out.push(`No progress was logged for “${g.name}”. Log where it stands, or adjust the goal if it has changed.`);
  if (kind !== "day") for (const g of i.savings.filter((x) => x.status === "active" && x.deadlineAt !== null)) if (!s.savings.some((x) => x.id === g.id)) out.push(`No contributions were recorded to “${g.name}” in this period.`);
  if (!out.length) out.push(s.habits.length || s.money || s.goals.length ? "Nothing stands out. Use the questions below to note what you want to keep or change." : "Not enough was recorded in this period to suggest changes.");
  return out;
}
