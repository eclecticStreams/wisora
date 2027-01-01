import type { Activity } from "./types";

/** Counts only what was recorded. A past "planned" item stays planned until the user says otherwise. */
export function activityStats(rows: Activity[]) {
  const count = (s: Activity["status"]) => rows.filter((r) => r.status === s).length;
  const completed = count("completed"), missed = count("missed");
  return { total: rows.length, completed, missed, planned: count("planned"),
    completionRate: completed + missed ? Math.round((completed / (completed + missed)) * 100) : null,
    minutes: rows.reduce((n, r) => n + (r.status === "completed" ? r.durationMin ?? 0 : 0), 0) };
}

export const newestFirst = (a: Activity, b: Activity) => (b.date + b.time).localeCompare(a.date + a.time) || b.createdAt - a.createdAt;
