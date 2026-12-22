import type { DateKey } from "@/features/habits/keys";
export type Freq = "weekly" | "monthly" | "yearly";
export const FREQUENCIES: [Freq, string][] = [["weekly", "Every week"], ["monthly", "Every month"], ["yearly", "Every year"]];
/**
 * A repeating money record (salary, rent, a subscription). It never creates transactions by itself:
 * each occurrence shows up as DUE and becomes a real transaction only when the user records it.
 */
export interface Recurring {
  id: string; ownerId: string; type: "income" | "expense" | "transfer";
  amountMinor: number; currency: string; accountId: string; destinationAccountId?: string; categoryId?: string;
  description: string; notes: string;
  frequency: Freq; startDate: DateKey; endDate: DateKey | null;
  /** Occurrences on or before this day are ignored (skipped, or passed while paused). */
  skipThrough: DateKey | null;
  active: boolean; createdAt: number; updatedAt: number;
}
