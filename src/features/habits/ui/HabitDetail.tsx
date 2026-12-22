"use client";
import { useState } from "react";
import { Card } from "@/components/ui";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { useLife } from "@/features/life/LifeProvider";
import { addMonths, daysInMonth, monthStartKey, weekdayOf, type DateKey } from "../keys";
import { completionLevel, computeHabitStats, isPausedOn, isScheduled, missedDays } from "../streaks";
import type { Habit, HabitLog } from "../types";
import { LogDialog } from "./LogDialog";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Supportive, data-based suggestions. Never shaming and never a claim about why. */
export function recoveryTip(h: Habit, missed: number, rate: number | null): string | null {
  if (missed === 0) return null;
  if (missed >= 4 || (rate !== null && rate < 50)) return "This has been hard to fit in lately. Consider a smaller version (a shorter session or fewer days a week), or pause it. You can change the schedule without losing your history.";
  return "A missed day happens. The next scheduled day is a fresh start: logging it takes under a minute.";
}

export function HabitDetail({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const { logs, today } = useLife();
  const mine = logs.filter((l) => l.habitId === habit.id);
  const byDate = new Map(mine.map((l) => [l.date, l]));
  const stats = computeHabitStats(habit, mine, today);
  const missed = missedDays(habit, mine, today, 7);
  const [month, setMonth] = useState(monthStartKey(today));
  const [editing, setEditing] = useState<DateKey | null>(null);
  const lead = (weekdayOf(month) + 6) % 7;
  const cells: (DateKey | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(month) }, (_, i) => month.slice(0, 8) + String(i + 1).padStart(2, "0"))];
  const tip = recoveryTip(habit, missed.length, stats.rate);
  const recentNotes = [...mine].filter((l) => l.note).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const ml = `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

  function describe(d: DateKey, l?: HabitLog) {
    const lv = completionLevel(habit, l);
    if (lv === "full") return "completed";
    if (lv === "minimum") return "completed at minimum";
    if (l) return "partly done";
    if (d > today || d < habit.startDate) return "not yet";
    if (isPausedOn(habit, d)) return "paused";
    return isScheduled(habit, d) ? (d === today ? "due today" : "missed") : "not scheduled";
  }

  return (
    <Dialog title={habit.name} onClose={onClose}>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div><dt className="text-xs text-muted">Current streak</dt><dd className="text-lg font-bold">{stats.currentStreak} {stats.unit}</dd></div>
        <div><dt className="text-xs text-muted">Longest streak</dt><dd className="text-lg font-bold">{stats.longestStreak} {stats.unit}</dd></div>
        <div><dt className="text-xs text-muted">Last 30 days</dt><dd className="text-lg font-bold">{stats.rate === null ? "—" : `${stats.rate}%`}</dd></div>
      </dl>
      <p className="mt-1 text-xs text-muted">Streaks are one measure. The 30-day rate ({stats.completed} of {stats.scheduled} scheduled{stats.atMinimum ? `, ${stats.atMinimum} at the minimum version` : ""}) shows consistency over time.</p>

      <div className="mt-5 flex items-center justify-between"><Button variant="ghost" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">‹</Button><h3 className="font-semibold" aria-live="polite">{ml}</h3><Button variant="ghost" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">›</Button></div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const l = byDate.get(d); const state = describe(d, l);
          const editable = d <= today && d >= habit.startDate;
          const mark = state === "completed" || state === "completed at minimum" ? "✓" : state === "partly done" ? "◐" : state === "missed" ? "○" : "";
          return <button key={d} disabled={!editable} onClick={() => setEditing(d)} aria-label={`${d}: ${state}`}
            className={`flex min-h-11 flex-col items-center justify-center rounded-lg border text-xs ${state.startsWith("completed") ? "border-primary bg-surface-2 font-semibold" : "border-border"} ${d === today ? "ring-2 ring-primary" : ""} ${editable ? "" : "opacity-40"}`}>
            <span>{Number(d.slice(8))}</span><span aria-hidden className="h-4 text-sm leading-4">{mark}{state === "completed at minimum" && <sub className="text-[9px]">min</sub>}</span></button>;
        })}
      </div>
      <p className="mt-2 text-xs text-muted">✓ done · ✓min minimum version · ◐ partly done · ○ missed. Tap a day to log or fix it.</p>

      {tip && <Card className="mt-4 bg-surface-2"><p className="text-sm font-medium">{missed.length} scheduled day{missed.length === 1 ? "" : "s"} missed this week</p><p className="mt-1 text-sm text-muted">{tip}</p></Card>}
      {recentNotes.length > 0 && <div className="mt-4"><h3 className="text-sm font-semibold">Recent notes</h3><ul className="mt-1 space-y-1 text-sm text-muted">{recentNotes.map((l) => <li key={l.id}><span className="font-medium text-text">{l.date}</span> {l.note}</li>)}</ul></div>}
      {editing && <LogDialog habit={habit} date={editing} existing={byDate.get(editing)} onClose={() => setEditing(null)} />}
    </Dialog>
  );
}
