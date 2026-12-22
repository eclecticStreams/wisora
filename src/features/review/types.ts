import type { DateKey } from "@/features/habits/keys";
export type ReviewKind = "day" | "week" | "month";
/** One review per kind per period (id = `${kind}_${period}`), where period is the first day of the day/week/month. */
export interface Review {
  id: string; ownerId: string; kind: ReviewKind; period: DateKey;
  wentWell: string; didntGoWell: string; obstacles: string; change: string;
  createdAt: number; updatedAt: number;
}
