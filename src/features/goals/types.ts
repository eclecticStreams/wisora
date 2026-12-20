import type { DateKey } from "@/features/habits/keys";

export const GOAL_TYPES = [
  ["financial", "Financial"], ["habit", "Habit-related"], ["learning", "Learning"], ["fitness", "Fitness"],
  ["productivity", "Productivity"], ["personal", "Personal development"], ["custom", "Custom"],
] as const;
export type GoalType = (typeof GOAL_TYPES)[number][0];
export interface Milestone { id: string; title: string; done: boolean }
/** Each entry records the goal's current value on a date (not a delta). */
export interface ProgressEntry { date: DateKey; value: number; note: string }
export interface LifeGoal {
  id: string; ownerId: string; name: string; description: string; type: GoalType;
  targetValue: number | null; unit: string; startDate: DateKey; deadline: DateKey | null;
  priority: "low" | "medium" | "high"; status: "active" | "paused" | "completed" | "archived";
  milestones: Milestone[]; progress: ProgressEntry[];
  linkedSavingsGoalId: string | null; // when set, progress is VERIFIED from recorded savings contributions
  createdAt: number; updatedAt: number;
}
