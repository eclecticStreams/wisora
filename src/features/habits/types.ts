import type { DateKey } from "./keys";

export type Frequency = "daily" | "weekdays" | "weekly";
/** A schedule in force from `from` onward. Changing a habit's schedule appends a version, so history is never rewritten. */
export interface ScheduleVersion { from: DateKey; frequency: Frequency; weekdays: number[]; weeklyTarget: number }
/** Inclusive pause window. `to: null` means paused until resumed. */
export interface Pause { from: DateKey; to: DateKey | null }

export const HABIT_CATEGORIES = ["Health", "Learning", "Money", "Work", "Mindfulness", "Relationships", "Other"] as const;

export interface Habit {
  id: string; ownerId: string; name: string; description: string; category: string;
  target: number | null; unit: string; // null target = simple yes/no habit
  startDate: DateKey; endDate: DateKey | null;
  schedule: ScheduleVersion[]; pauses: Pause[];
  status: "active" | "archived";
  linkedGoalId: string | null;
  /** Minimum Viable Day: a smaller version that still counts on hard days. Quantified habits use `target`; yes/no habits use `label`. */
  minimum?: { label: string; target: number | null } | null;
  createdAt: number; updatedAt: number;
}
/** One document per habit per day (id = `${habitId}_${date}`), so a day can never be completed twice. */
export interface HabitLog {
  id: string; ownerId: string; habitId: string; date: DateKey;
  value: number | null; note: string;
  /** Yes/no habits only: this day was done at the minimum version. */
  minimum?: boolean;
  createdAt: number; updatedAt: number;
}
export const logId = (habitId: string, date: DateKey) => `${habitId}_${date}`;
