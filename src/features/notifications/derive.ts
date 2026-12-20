import { budgetProgress } from "@/features/finance/budget";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor, goalProgress as savingsProgress } from "@/features/finance/savings";
import type { Budget, SavingsGoal, Transaction } from "@/features/finance/types";
import { lifeGoalProgress } from "@/features/goals/progress";
import type { LifeGoal } from "@/features/goals/types";
import type { DateKey } from "@/features/habits/keys";
import { isComplete, isDueOn } from "@/features/habits/streaks";
import { logId, type Habit, type HabitLog } from "@/features/habits/types";

export interface Prefs { habits: boolean; budgets: boolean; goals: boolean }
export const DEFAULT_PREFS: Prefs = { habits: true, budgets: true, goals: true };
export interface AppNotification { id: string; category: "habits" | "budgets" | "goals"; title: string; body: string; href: string }

interface Input {
  habits: Habit[]; logs: HabitLog[]; budgets: Budget[]; savings: SavingsGoal[]; lifeGoals: LifeGoal[]; transactions: Transaction[];
  today: DateKey; now: number; timezone: string; prefs: Prefs;
}

/**
 * Notifications are derived from the user's own records each time the screen opens. They are
 * neutral and factual (no shaming), and nothing is stored or pushed: there is no read state.
 */
export function deriveNotifications(i: Input): AppNotification[] {
  const out: AppNotification[] = [];
  if (i.prefs.habits) {
    const todo = i.habits.filter((h) => isDueOn(h, i.today) && !isComplete(h, i.logs.find((l) => l.id === logId(h.id, i.today))));
    if (todo.length) out.push({ id: "habits-today", category: "habits", href: "/habits", title: `${todo.length} habit${todo.length === 1 ? "" : "s"} still open today`, body: todo.slice(0, 4).map((h) => h.name).join(", ") + (todo.length > 4 ? "…" : "") });
  }
  if (i.prefs.budgets) {
    for (const b of i.budgets.filter((x) => !x.archived)) {
      const p = budgetProgress(b, i.transactions, i.now, i.timezone);
      if (p.state === "over") out.push({ id: `budget-${b.id}`, category: "budgets", href: "/money/budgets", title: `${b.name} is over budget`, body: `${formatMoney(p.spentMinor, b.currency)} spent of ${formatMoney(b.amountMinor, b.currency)}, ${formatMoney(-p.remainingMinor, b.currency)} over.` });
      else if (p.state === "warning") out.push({ id: `budget-${b.id}`, category: "budgets", href: "/money/budgets", title: `${b.name} is at ${p.percent}% of its budget`, body: `${formatMoney(p.remainingMinor, b.currency)} left in this period.` });
    }
  }
  if (i.prefs.goals) {
    for (const g of i.lifeGoals.filter((x) => x.status === "active" && x.deadline)) {
      const p = lifeGoalProgress(g, i.today);
      if (p.percent === 100) continue;
      if (p.overdue) out.push({ id: `goal-${g.id}`, category: "goals", href: "/goals", title: `${g.name} is past its deadline`, body: "You can extend the deadline, adjust the target or archive it." });
      else if (p.daysLeft !== null && p.daysLeft <= 7) out.push({ id: `goal-${g.id}`, category: "goals", href: "/goals", title: `${g.name} is due ${p.daysLeft === 0 ? "today" : `in ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}`}`, body: p.percent === null ? "No measurable progress is recorded yet." : `${p.percent}% complete.` });
    }
    for (const s of i.savings.filter((x) => x.status === "active" && x.deadlineAt !== null)) {
      const p = savingsProgress(s, contributionsFor(s.id, i.transactions), i.now);
      if (p.reached) continue;
      const days = Math.ceil((s.deadlineAt! - i.now) / 86_400_000);
      if (p.overdue || days <= 7) out.push({ id: `saving-${s.id}`, category: "goals", href: "/money/savings", title: p.overdue ? `${s.name} savings goal is past its deadline` : `${s.name} savings goal is due in ${Math.max(days, 0)} day${days === 1 ? "" : "s"}`, body: `${p.percent}% saved, ${formatMoney(p.remainingMinor, s.currency)} to go.` });
    }
  }
  return out;
}
