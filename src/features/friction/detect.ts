import { addDays, weekStart, type DateKey } from "@/features/habits/keys";
import { isPaused, missedDays, occurrences } from "@/features/habits/streaks";
import type { Habit, HabitLog } from "@/features/habits/types";
import { median } from "@/features/statements/analyze";
import type { Obstacle, ObstacleId } from "./types";

export interface Friction {
  habitId: string; kind: "returning" | "target" | "missed";
  headline: string; detail: string; missed: number;
  /** For "target": a target near what the user actually does, from their own logs. */
  suggestedTarget?: number;
  answered?: Obstacle;
}

/**
 * Finds habits that may need a lighter touch, using only the user's logs. One finding per habit:
 *  returning: active but nothing logged for 7+ days (no catch-up is implied)
 *  target:    quantified habit where something is usually logged but the target is rarely reached
 *  missed:    two or more scheduled days missed in the last 7 (or last week's weekly target missed)
 * Wording is neutral: it never blames and never assumes the reason; the user is asked.
 */
export function detectFriction(habits: Habit[], logs: HabitLog[], obstacles: Obstacle[], today: DateKey): Friction[] {
  const out: Friction[] = [];
  const wk = weekStart(today);
  for (const h of habits) {
    if (h.status !== "active" || isPaused(h) || h.startDate > addDays(today, -7)) continue;
    const mine = logs.filter((l) => l.habitId === h.id);
    const answered = obstacles.find((o) => o.id === `${h.id}_${wk}`);
    const last = mine.reduce<DateKey | null>((m, l) => (!m || l.date > m ? l.date : m), null);
    if (!last || last < addDays(today, -6)) {
      out.push({ habitId: h.id, kind: "returning", missed: 0, answered, headline: `Ready to pick “${h.name}” back up?`, detail: last ? `Nothing logged since ${last}. There's no catching up to do: today is a fresh start.` : "Nothing has been logged yet. Starting small is fine." });
      continue;
    }
    const occ = occurrences(h, logs, today).filter((o) => !o.pending && o.key >= addDays(today, -29));
    if (h.target !== null && occ.length >= 8) {
      const partial = occ.filter((o) => o.kind === "day" && o.level === "partial").length;
      const full = occ.filter((o) => o.done).length;
      if (partial >= 5 && full / occ.length < 0.4) {
        const vals = mine.filter((l) => l.date >= addDays(today, -29) && (l.value ?? 0) > 0).map((l) => l.value!);
        const suggestedTarget = Math.max(1, Math.round(median(vals)));
        out.push({ habitId: h.id, kind: "target", missed: occ.length - full, answered, suggestedTarget, headline: `The target for “${h.name}” may be bigger than your days allow`, detail: `You logged something on ${partial + full} days but reached ${h.target}${h.unit ? " " + h.unit : ""} on only ${full}. Your typical day is around ${suggestedTarget}.` });
        continue;
      }
    }
    const missed = missedDays(h, logs, today, 7).length;
    const lastWeek = occ.filter((o) => o.kind === "week").slice(-1)[0];
    if (missed >= 2) out.push({ habitId: h.id, kind: "missed", missed, answered, headline: `“${h.name}” was missed ${missed} times this past week`, detail: "That happens. Knowing what got in the way helps pick a plan that fits." });
    else if (lastWeek && !lastWeek.done && lastWeek.key < wk) out.push({ habitId: h.id, kind: "missed", missed: 1, answered, headline: `Last week's target for “${h.name}” wasn't reached`, detail: "Knowing what got in the way helps pick a plan that fits." });
  }
  const order = { returning: 0, target: 1, missed: 2 } as const;
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

export type FixType = "minimum" | "edit" | "pause7" | "stack";
export interface Fix { type: FixType; label: string; why: string }
/** Practical adjustments for each reason. Only the first three change data; "stack" is advice. */
export function fixesFor(reason: ObstacleId, h: Habit): Fix[] {
  const minimum: Fix = { type: "minimum", label: h.minimum ? "Use the minimum version today" : "Add a minimum version", why: "A smaller version still counts, so hard days don't break your streak." };
  const edit: Fix = { type: "edit", label: "Adjust the habit", why: "Change the target, the days, or how often." };
  const pause: Fix = { type: "pause7", label: "Pause for 7 days", why: "Paused days are not counted as misses." };
  switch (reason) {
    case "busy": case "tired": return [minimum, pause];
    case "too_big": return [minimum, edit];
    case "schedule": return [edit, pause];
    case "forgot": return [{ type: "stack", label: "Attach it to a routine", why: "Do it right after something you already do daily, such as brushing your teeth or your first coffee. Wisora can't send reminders yet." }, minimum];
    case "motivation": return [edit, pause];
    case "away": return [pause];
    default: return [edit, minimum];
  }
}
