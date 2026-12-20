import type { DateKey } from "@/features/habits/keys";
export const NOTE_KINDS = [["note", "Note"], ["idea", "Idea"], ["decision", "Decision"], ["reminder", "Reminder"]] as const;
export type NoteKind = (typeof NOTE_KINDS)[number][0];
/** Quick-capture items. Decisions here are simple notes; the full Decision Journal is a later release. */
export interface Note {
  id: string; ownerId: string; kind: NoteKind; text: string;
  remindOn: DateKey | null; // reminders (and any note) can carry a date; it surfaces in Today and Notifications, not as a push
  done: boolean; createdAt: number; updatedAt: number;
}
