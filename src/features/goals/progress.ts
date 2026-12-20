import { daysBetween, type DateKey } from "@/features/habits/keys";
import type { LifeGoal } from "./types";

export type ProgressKind = "verified-savings" | "numeric" | "milestones" | "none";
export interface LifeGoalProgress {
  kind: ProgressKind; percent: number | null; current: number | null; remaining: number | null;
  daysLeft: number | null; overdue: boolean; milestonesDone: number; milestonesTotal: number;
}

export const currentValue = (g: LifeGoal): number => {
  let latest: { date: DateKey; value: number } | null = null;
  for (const e of g.progress) if (!latest || e.date >= latest.date) latest = e;
  return latest?.value ?? 0;
};

/**
 * Progress source priority:
 *  1. linked savings goal -> VERIFIED from recorded contributions (money, in minor units)
 *  2. numeric target     -> latest value the user logged (self-reported)
 *  3. milestones         -> share completed
 * Verified and self-reported progress are never blended.
 */
export function lifeGoalProgress(g: LifeGoal, today: DateKey, savings?: { contributedMinor: number; targetMinor: number }): LifeGoalProgress {
  const done = g.milestones.filter((m) => m.done).length, total = g.milestones.length;
  const daysLeft = g.deadline ? daysBetween(today, g.deadline) : null;
  const finished = g.status === "completed";
  const overdue = !finished && daysLeft !== null && daysLeft < 0;
  const base = { daysLeft, overdue, milestonesDone: done, milestonesTotal: total };
  if (g.linkedSavingsGoalId && savings && savings.targetMinor > 0) {
    return { ...base, kind: "verified-savings", current: savings.contributedMinor, remaining: Math.max(0, savings.targetMinor - savings.contributedMinor),
      percent: Math.min(100, Math.floor((savings.contributedMinor / savings.targetMinor) * 100)) };
  }
  if (g.targetValue && g.targetValue > 0) {
    const cur = currentValue(g);
    return { ...base, kind: "numeric", current: cur, remaining: Math.max(0, g.targetValue - cur), percent: Math.min(100, Math.floor((cur / g.targetValue) * 100)) };
  }
  if (total > 0) return { ...base, kind: "milestones", current: null, remaining: total - done, percent: Math.floor((done / total) * 100) };
  return { ...base, kind: "none", current: null, remaining: null, percent: null };
}
