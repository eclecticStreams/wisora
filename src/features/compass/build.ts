import { budgetProgress } from "@/features/finance/budget";
import { summarisePeriod } from "@/features/finance/ledger";
import { monthBounds, toDateInput } from "@/features/finance/dates";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor, goalProgress as savingsProgress } from "@/features/finance/savings";
import type { Account, Budget, SavingsGoal, Transaction } from "@/features/finance/types";
import { lifeGoalProgress } from "@/features/goals/progress";
import type { LifeGoal } from "@/features/goals/types";
import type { DateKey } from "@/features/habits/keys";
import { computeHabitStats, isComplete, isDueOn } from "@/features/habits/streaks";
import { logId, type Habit, type HabitLog } from "@/features/habits/types";
import type { Note } from "@/features/notes/types";
import { detectFriction } from "@/features/friction/detect";
import type { Obstacle } from "@/features/friction/types";
import { dueOccurrences } from "@/features/recurring/schedule";
import type { Recurring } from "@/features/recurring/types";

export interface CompassAction {
  id: string; kind: "reminder" | "budget" | "goal" | "saving" | "habit" | "record";
  title: string; why: string; score: number;
  href?: string;
  /** Present on habit actions so the screen can complete them in place. */
  habitId?: string; canMinimum?: boolean; yesNo?: boolean;
}
export interface Compass {
  where: { label: string; value: string }[];
  priorities: CompassAction[];
  smallest: CompassAction | null;
  habits: { done: number; total: number };
  empty: boolean; // nothing recorded anywhere yet
}
export interface CompassInput {
  habits: Habit[]; logs: HabitLog[]; notes: Note[]; obstacles: Obstacle[]; recurring: Recurring[]; budgets: Budget[]; savings: SavingsGoal[]; lifeGoals: LifeGoal[];
  transactions: Transaction[]; accounts: Account[]; today: DateKey; now: number; timezone: string; currency: string;
  /** Action ids the user has dismissed or postponed. */
  hidden: Set<string>;
}

/**
 * Daily Compass: answers "where am I", "what matters most today" and "what is the easiest useful next
 * step". Fully derived from the user's own records with fixed, explainable ranking, no AI and no
 * stored state. Every action says why it is shown.
 */
export function buildCompass(i: CompassInput): Compass {
  const all: CompassAction[] = [];
  const logOf = (h: Habit) => i.logs.find((l) => l.id === logId(h.id, i.today));

  // Reminders due today or earlier.
  for (const n of i.notes.filter((x) => !x.done && x.remindOn && x.remindOn <= i.today))
    all.push({ id: `note:${n.id}`, kind: "reminder", score: 100, title: n.text.length > 70 ? n.text.slice(0, 67) + "…" : n.text, why: n.remindOn === i.today ? "Reminder for today" : `Reminder from ${n.remindOn}`, href: "/notes" });

  // Budgets.
  for (const b of i.budgets.filter((x) => !x.archived)) {
    const p = budgetProgress(b, i.transactions, i.now, i.timezone);
    if (p.state === "over") all.push({ id: `budget:${b.id}`, kind: "budget", score: 80, title: `${b.name} is over budget`, why: `${formatMoney(-p.remainingMinor, b.currency)} over for this period`, href: "/money/budgets" });
    else if (p.state === "warning") all.push({ id: `budget:${b.id}`, kind: "budget", score: 55, title: `${b.name} is at ${p.percent}% of its budget`, why: `${formatMoney(p.remainingMinor, b.currency)} left this period`, href: "/money/budgets" });
  }

  // Goals and savings goals by deadline.
  let dueSoon = 0;
  for (const g of i.lifeGoals.filter((x) => x.status === "active")) {
    const p = lifeGoalProgress(g, i.today);
    if (p.percent === 100) continue;
    if (p.overdue) { dueSoon++; all.push({ id: `goal:${g.id}`, kind: "goal", score: 75, title: `${g.name} is past its deadline`, why: "Extend the deadline, adjust the target, or archive it", href: "/goals" }); }
    else if (p.daysLeft !== null && p.daysLeft <= 7) { dueSoon++; all.push({ id: `goal:${g.id}`, kind: "goal", score: p.daysLeft <= 3 ? 70 : 50, title: `${g.name} is due ${p.daysLeft === 0 ? "today" : `in ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}`}`, why: p.percent === null ? "No measurable progress recorded yet" : `${p.percent}% complete`, href: "/goals" }); }
    else if (g.priority === "high" && p.daysLeft === null) all.push({ id: `goal:${g.id}`, kind: "goal", score: 35, title: `Move “${g.name}” forward`, why: "High-priority goal with no deadline", href: "/goals" });
  }
  for (const s of i.savings.filter((x) => x.status === "active" && x.deadlineAt !== null)) {
    const p = savingsProgress(s, contributionsFor(s.id, i.transactions), i.now);
    const days = Math.ceil((s.deadlineAt! - i.now) / 86_400_000);
    if (!p.reached && (p.overdue || days <= 7)) { dueSoon++; all.push({ id: `saving:${s.id}`, kind: "saving", score: 60, title: p.overdue ? `${s.name} savings goal is past its deadline` : `${s.name} savings goal is due in ${Math.max(days, 0)} day${days === 1 ? "" : "s"}`, why: `${p.percent}% saved, ${formatMoney(p.remainingMinor, s.currency)} to go`, href: "/money/savings" }); }
  }

  // Habits due today.
  const due = i.habits.filter((h) => isDueOn(h, i.today));
  const open = due.filter((h) => !isComplete(h, logOf(h)));
  for (const h of open) {
    const s = computeHabitStats(h, i.logs, i.today);
    const atRisk = s.currentStreak >= 5;
    all.push({
      id: `habit:${h.id}`, kind: "habit", score: atRisk ? 65 : 50, habitId: h.id, yesNo: h.target === null, canMinimum: h.target === null ? !!h.minimum : h.minimum?.target != null, href: "/habits",
      title: h.name, why: atRisk ? `Keeps your ${s.currentStreak}-${s.unit === "weeks" ? "week" : "day"} streak going` : h.target !== null ? `Target ${h.target}${h.unit ? " " + h.unit : ""}${logOf(h) ? `, ${logOf(h)!.value ?? 0} so far` : ""}` : "Due today",
    });
  }

  // Recurring money items that have come due (never recorded automatically).
  const recordedIds = new Set(i.transactions.map((t) => t.id));
  const dueRecurring = i.recurring.reduce((n, r) => n + dueOccurrences(r, recordedIds, i.today).length, 0);
  if (dueRecurring) all.push({ id: "recurring:due", kind: "record", score: 58, title: `${dueRecurring} recurring item${dueRecurring === 1 ? " is" : "s are"} due`, why: "Review and record them. Nothing is added until you confirm", href: "/money/recurring" });

  // Habits that may need adjusting: ask what got in the way (once per week per habit).
  for (const f of detectFriction(i.habits, i.logs, i.obstacles, i.today).filter((x) => !x.answered))
    all.push({ id: `friction:${f.habitId}`, kind: "habit", score: 45, habitId: undefined, title: f.kind === "target" ? f.headline : `What got in the way of “${i.habits.find((h) => h.id === f.habitId)?.name}”?`, why: f.kind === "returning" ? "Nothing logged for a week. A fresh start is fine" : f.kind === "target" ? "Your own logs suggest a smaller target may fit" : `Missed ${f.missed} recently. Knowing why helps pick a plan that fits`, href: "/habits" });

  // Gentle nudge to record spending when no transaction is dated today.
  const recordedToday = i.transactions.some((t) => toDateInput(t.occurredAt, i.timezone) === i.today);
  if (i.accounts.some((a) => !a.archived) && !recordedToday) all.push({ id: "record:today", kind: "record", score: 30, title: "Record today's spending", why: "Nothing is recorded for today yet. It takes about a minute.", href: "/money/transactions" });

  const visible = all.filter((a) => !i.hidden.has(a.id)).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const priorities = visible.slice(0, 5);

  // Smallest next step: the lowest-effort useful action, in this order:
  // a yes/no habit with a minimum version, any yes/no habit, any other habit, recording spending, a goal.
  const openHabits = visible.filter((a) => a.kind === "habit");
  const minHabit = openHabits.find((a) => a.yesNo && a.canMinimum);
  const smallest: CompassAction | null = minHabit
    ? { ...minHabit, title: `Just do the minimum: ${i.habits.find((h) => h.id === minHabit.habitId)?.minimum?.label ?? minHabit.title}`, why: "A small version still counts and keeps you moving" }
    : openHabits.find((a) => a.yesNo) ?? openHabits[0] ?? visible.find((a) => a.kind === "record") ?? visible.find((a) => a.kind === "goal") ?? null;

  const [from, to] = monthBounds(i.now, i.timezone);
  const cur = i.accounts.some((a) => a.currency === i.currency) ? i.currency : i.accounts[0]?.currency;
  const where: Compass["where"] = [];
  where.push({ label: "Habits today", value: due.length ? `${due.length - open.length} of ${due.length} done` : "None due" });
  if (cur && i.transactions.length) { const s = summarisePeriod(i.transactions, cur, from, to); where.push({ label: "This month", value: `${formatMoney(s.incomeMinor, cur)} in, ${formatMoney(s.expenseMinor, cur)} out` }); }
  const overBudgets = all.filter((a) => a.kind === "budget").length;
  if (i.budgets.some((b) => !b.archived)) where.push({ label: "Budgets", value: overBudgets ? `${overBudgets} near or over limit` : "All on track" });
  const activeGoals = i.lifeGoals.filter((g) => g.status === "active").length + i.savings.filter((s) => s.status === "active").length;
  if (activeGoals) where.push({ label: "Goals", value: `${activeGoals} active${dueSoon ? `, ${dueSoon} due soon or late` : ""}` });

  return {
    where, priorities, smallest, habits: { done: due.length - open.length, total: due.length },
    empty: !i.accounts.length && !i.habits.length && !i.lifeGoals.length && !i.savings.length && !i.notes.length,
  };
}
