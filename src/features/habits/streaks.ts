import { addDays, daysBetween, weekdayOf, type DateKey } from "./keys";
import type { Habit, HabitLog, ScheduleVersion } from "./types";

export const scheduleAt = (h: Habit, date: DateKey): ScheduleVersion | null => {
  let found: ScheduleVersion | null = null;
  for (const v of h.schedule) if (v.from <= date && (!found || v.from >= found.from)) found = v;
  return found;
};
export const isPausedOn = (h: Habit, date: DateKey) => h.pauses.some((p) => p.from <= date && (p.to === null || date <= p.to));
export const isActiveOn = (h: Habit, date: DateKey) => date >= h.startDate && (!h.endDate || date <= h.endDate);
export const isPaused = (h: Habit) => h.pauses.some((p) => p.to === null);

/** Daily/weekday habits: is this specific day a scheduled occurrence? (Weekly habits are judged per week.) */
export function isScheduled(h: Habit, date: DateKey): boolean {
  if (!isActiveOn(h, date) || isPausedOn(h, date)) return false;
  const v = scheduleAt(h, date);
  if (!v) return false;
  return v.frequency === "daily" || (v.frequency === "weekdays" && v.weekdays.includes(weekdayOf(date)));
}
/** Does the habit apply today at all (including weekly habits, which can be done any active day)? */
export function isDueOn(h: Habit, date: DateKey): boolean {
  if (h.status !== "active" || !isActiveOn(h, date) || isPausedOn(h, date)) return false;
  const v = scheduleAt(h, date);
  return !!v && (v.frequency === "weekly" || isScheduled(h, date));
}
export type Level = "full" | "minimum" | "partial" | "none";
/** How much of the habit a day's log covers. Minimum days count as complete (that is their purpose) but are tracked separately. */
export function completionLevel(h: Habit, log?: HabitLog): Level {
  if (!log) return "none";
  if (h.target === null) return log.minimum ? "minimum" : "full";
  const v = log.value ?? 0;
  if (v >= h.target) return "full";
  const m = h.minimum;
  if (m && m.target !== null && v >= m.target) return "minimum";
  return "partial";
}
/** A day counts when done in full or at the minimum version. */
export const isComplete = (h: Habit, log?: HabitLog): boolean => { const l = completionLevel(h, log); return l === "full" || l === "minimum"; };

export interface Occurrence { key: DateKey; done: boolean; pending: boolean; kind: "day" | "week"; level?: Level }
export interface HabitStats {
  currentStreak: number; longestStreak: number; unit: "days" | "weeks";
  completed: number; scheduled: number; rate: number | null; // trailing window, pending excluded
  atMinimum: number; // of `completed`, how many were minimum-version days
  weekProgress: { done: number; target: number } | null;
}

/**
 * Builds the chronological list of occurrences up to `today`.
 *  - daily/weekdays versions: each scheduled day is one occurrence
 *  - weekly versions: each (partial) week from the day the version applies is one occurrence,
 *    met when completed days >= min(target, days available that week)
 * An occurrence that is not done but still open (today, or the current week) is `pending`: it neither extends nor breaks a streak.
 * Paused days and days outside start/end are not occurrences at all.
 */
export function occurrences(h: Habit, logs: HabitLog[], today: DateKey): Occurrence[] {
  const byDate = new Map(logs.filter((l) => l.habitId === h.id).map((l) => [l.date, l]));
  const out: Occurrence[] = [];
  let d = h.startDate;
  while (d <= today) {
    const v = scheduleAt(h, d);
    if (!v) { d = addDays(d, 1); continue; }
    if (v.frequency === "weekly") {
      const sunday = addDays(d, (7 - weekdayOf(d)) % 7);
      let available = 0, done = 0;
      for (let x = d; x <= sunday; x = addDays(x, 1)) {
        if (!isActiveOn(h, x) || isPausedOn(h, x)) continue;
        available++;
        if (x <= today && isComplete(h, byDate.get(x))) done++;
      }
      if (available > 0) {
        const met = done >= Math.min(v.weeklyTarget, available);
        out.push({ key: d, done: met, pending: !met && sunday >= today, kind: "week" });
      }
      d = addDays(sunday, 1);
    } else {
      if (isScheduled(h, d)) {
        const level = completionLevel(h, byDate.get(d));
        const done = level === "full" || level === "minimum";
        out.push({ key: d, done, pending: !done && d === today, kind: "day", level });
      }
      d = addDays(d, 1);
    }
  }
  return out;
}

export function computeHabitStats(h: Habit, logs: HabitLog[], today: DateKey, windowDays = 30): HabitStats {
  const occ = occurrences(h, logs, today);
  let current = 0;
  for (let i = occ.length - 1; i >= 0; i--) {
    const o = occ[i]!;
    if (o.pending) continue;
    if (!o.done) break;
    current++;
  }
  let longest = 0, run = 0;
  for (const o of occ) {
    if (o.pending) continue;
    run = o.done ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  const from = addDays(today, -(windowDays - 1));
  const inWindow = occ.filter((o) => o.key >= from && !o.pending);
  const completed = inWindow.filter((o) => o.done).length;
  const latest = scheduleAt(h, today);
  let weekProgress: HabitStats["weekProgress"] = null;
  const lastOcc = occ[occ.length - 1];
  if (latest?.frequency === "weekly" && lastOcc?.kind === "week" && daysBetween(lastOcc.key, today) < 7) {
    const sunday = addDays(lastOcc.key, (7 - weekdayOf(lastOcc.key)) % 7);
    let done = 0;
    const byDate = new Map(logs.filter((l) => l.habitId === h.id).map((l) => [l.date, l]));
    for (let x = lastOcc.key; x <= sunday && x <= today; x = addDays(x, 1)) if (!isPausedOn(h, x) && isComplete(h, byDate.get(x))) done++;
    weekProgress = { done, target: latest.weeklyTarget };
  }
  return {
    currentStreak: current, longestStreak: longest, unit: latest?.frequency === "weekly" ? "weeks" : "days",
    completed, atMinimum: inWindow.filter((o) => o.done && o.level === "minimum").length, scheduled: inWindow.length, rate: inWindow.length ? Math.round((completed / inWindow.length) * 100) : null, weekProgress,
  };
}

/** Scheduled days (not today) in the last `days` days that were not completed. */
export function missedDays(h: Habit, logs: HabitLog[], today: DateKey, days = 7): DateKey[] {
  const from = addDays(today, -days);
  return occurrences(h, logs, today).filter((o) => o.kind === "day" && !o.done && !o.pending && o.key >= from).map((o) => o.key);
}
