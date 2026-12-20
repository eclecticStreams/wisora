import type { DateKey } from "@/features/habits/keys";
export const OBSTACLES = [
  ["busy", "Too busy"], ["tired", "Too tired"], ["forgot", "I forgot"], ["too_big", "The target felt too big"],
  ["schedule", "The schedule doesn't fit my week"], ["motivation", "I lost interest"], ["away", "Sick or away"], ["other", "Something else"],
] as const;
export type ObstacleId = (typeof OBSTACLES)[number][0];
/** One answer per habit per week (id = `${habitId}_${weekStart}`), so answering again simply edits it. */
export interface Obstacle { id: string; ownerId: string; habitId: string; weekStart: DateKey; reason: ObstacleId; note: string; createdAt: number; updatedAt: number }
export const obstacleLabel = (id: ObstacleId) => OBSTACLES.find(([v]) => v === id)?.[1] ?? id;
