import type { DateKey } from "@/features/habits/keys";

export const STATUSES = ["planned", "completed", "missed", "cancelled", "rescheduled"] as const;
export type ActivityStatus = (typeof STATUSES)[number];
/** Suggestions only: any category text is allowed, so new ones need no code change. */
export const CATEGORIES = ["Creative work", "Mediary", "Eclectic Visuals", "Event or seminar", "Application", "Football", "Workout", "Academic", "Achievement", "Social media", "Personal"];

export const SUBCATEGORIES: Record<string, string[]> = {
  "Creative work": ["Flyer", "Poster", "Social media graphic", "Brand identity", "Video editing", "Advertisement", "Content creation"],
  "Mediary": ["Post", "Article", "Graphic", "Video"], "Eclectic Visuals": ["Client project", "Design", "Advertisement"],
  "Event or seminar": ["Seminar", "Webinar", "Workshop", "Conference", "Course", "Training"],
  "Application": ["Job", "Scholarship", "Fellowship", "Internship", "Grant", "Competition", "Leadership"],
  "Academic": ["Course", "Assignment", "Test", "Examination", "Result"],
  "Achievement": ["Award", "Certification", "Leadership position", "Milestone", "Book completed", "Skill", "Networking"],
};

export interface Activity {
  id: string; ownerId: string; title: string; category: string; subcategory: string;
  date: DateKey; time: string; organisation: string; location: string; description: string; link: string;
  durationMin: number | null; costMinor: number | null; currency: string;
  status: ActivityStatus; goalId?: string; details?: Record<string, string | number>; createdAt: number; updatedAt: number;
}
