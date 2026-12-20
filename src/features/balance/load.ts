import type { SavingsGoal } from "@/features/finance/types";
import { contributionsFor } from "@/features/finance/savings";
import type { Transaction } from "@/features/finance/types";
import { goalProgress } from "@/features/finance/savings";
import type { LifeGoal } from "@/features/goals/types";
import { addDays, daysBetween, type DateKey } from "@/features/habits/keys";
import { isPaused, occurrences, scheduleAt } from "@/features/habits/streaks";
import type { Habit, HabitLog } from "@/features/habits/types";

export type LoadLevel = "unknown" | "light" | "balanced" | "heavy";
export interface LoadReport {
  level: LoadLevel;
  activeHabits: number; weeklyPlanned: number; weeklyDone: number | null; rate: number | null; // last 28 days, daily/weekday habits only
  activeGoals: number; highPriority: number;
  dueSoon: { id: string; name: string; kind: "goal" | "saving"; days: number }[];
  reasons: string[];
  struggling: { id: string; name: string; rate: number }[];
  pauseCandidates: { kind: "goal" | "habit"; id: string; name: string; why: string }[];
}
interface Input { habits: Habit[]; logs: HabitLog[]; lifeGoals: LifeGoal[]; savings: SavingsGoal[]; transactions: Transaction[]; today: DateKey; now: number }

/**
 * Compares what is planned with what the user has actually been doing, from their own records.
 * "Heavy" means planned work outpaces recent follow-through, or many high priorities / deadlines
 * collide. It is a prompt to simplify, never a judgement.
 */
export function loadReport(i: Input): LoadReport {
  const habits = i.habits.filter((h) => h.status === "active" && !isPaused(h));
  let weeklyPlanned = 0;
  for (const h of habits) { const v = scheduleAt(h, i.today); if (v) weeklyPlanned += v.frequency === "daily" ? 7 : v.frequency === "weekdays" ? v.weekdays.length : v.weeklyTarget; }

  let planned = 0, done = 0;
  const struggling: LoadReport["struggling"] = [];
  for (const h of habits) {
    const occ = occurrences(h, i.logs, i.today).filter((o) => o.kind === "day" && !o.pending && o.key >= addDays(i.today, -27));
    const d = occ.filter((o) => o.done).length;
    planned += occ.length; done += d;
    if (occ.length >= 8 && d / occ.length < 0.5) struggling.push({ id: h.id, name: h.name, rate: Math.round((d / occ.length) * 100) });
  }
  const rate = planned >= 8 ? Math.round((done / planned) * 100) : null;

  const goals = i.lifeGoals.filter((g) => g.status === "active");
  const highPriority = goals.filter((g) => g.priority === "high").length;
  const dueSoon: LoadReport["dueSoon"] = [];
  for (const g of goals) if (g.deadline) { const d = daysBetween(i.today, g.deadline); if (d <= 14) dueSoon.push({ id: g.id, name: g.name, kind: "goal", days: d }); }
  for (const s of i.savings.filter((x) => x.status === "active" && x.deadlineAt !== null)) {
    const p = goalProgress(s, contributionsFor(s.id, i.transactions), i.now), d = Math.ceil((s.deadlineAt! - i.now) / 86_400_000);
    if (!p.reached && d <= 14) dueSoon.push({ id: s.id, name: s.name, kind: "saving", days: d });
  }
  dueSoon.sort((a, b) => a.days - b.days);

  const reasons: string[] = [];
  const heavyByRate = rate !== null && rate < 55 && weeklyPlanned >= 7;
  if (heavyByRate) reasons.push(`You plan about ${weeklyPlanned} habit actions a week and completed ${rate}% of scheduled ones over the last four weeks.`);
  if (highPriority >= 4) reasons.push(`${highPriority} goals are marked high priority. When most things are top priority, they compete.`);
  if (dueSoon.length >= 3) reasons.push(`${dueSoon.length} goals fall due within two weeks.`);
  const heavy = heavyByRate || highPriority >= 4 || dueSoon.length >= 3;
  const light = !heavy && rate !== null && rate >= 80 && weeklyPlanned <= 14 && highPriority <= 2 && dueSoon.length <= 1;
  if (light) reasons.push(`You completed ${rate}% of scheduled habits over the last four weeks, with a manageable amount planned.`);
  const level: LoadLevel = heavy ? "heavy" : light ? "light" : rate === null && !goals.length ? "unknown" : "balanced";
  if (level === "balanced") reasons.push(rate === null ? "There isn't enough habit history yet to compare plans with follow-through." : `Follow-through is ${rate}% over the last four weeks, which is within a workable range.`);

  const pauseCandidates: LoadReport["pauseCandidates"] = [];
  for (const g of goals.filter((x) => x.priority !== "high")) {
    if (g.deadline && daysBetween(i.today, g.deadline) <= 14) continue;
    const last = g.progress.reduce<DateKey | null>((m, p) => (!m || p.date > m ? p.date : m), null) ?? g.startDate;
    const idle = daysBetween(last, i.today);
    if (idle >= 30) pauseCandidates.push({ kind: "goal", id: g.id, name: g.name, why: `No progress logged for ${idle} days` });
  }
  for (const h of habits) {
    if (h.startDate > addDays(i.today, -21)) continue;
    const last = i.logs.filter((l) => l.habitId === h.id).reduce<DateKey | null>((m, l) => (!m || l.date > m ? l.date : m), null);
    if (!last || last < addDays(i.today, -21)) pauseCandidates.push({ kind: "habit", id: h.id, name: h.name, why: last ? `Nothing logged since ${last}` : "Nothing logged yet" });
  }
  return { level, activeHabits: habits.length, weeklyPlanned, weeklyDone: rate === null ? null : Math.round(done / 4), rate, activeGoals: goals.length, highPriority, dueSoon, reasons, struggling, pauseCandidates: pauseCandidates.slice(0, 6) };
}
