import { describe, expect, it } from "vitest";
import { currentValue, lifeGoalProgress } from "@/features/goals/progress";
import type { LifeGoal } from "@/features/goals/types";

const goal = (o: Partial<LifeGoal> = {}): LifeGoal => ({ id: "g", ownerId: "u", name: "Read 12 books", description: "", type: "learning", targetValue: null, unit: "books", startDate: "2026-01-01", deadline: null, priority: "medium", status: "active", milestones: [], progress: [], linkedSavingsGoalId: null, createdAt: 0, updatedAt: 0, ...o });
const T = "2026-12-15";

describe("life goal progress", () => {
  it("uses the latest logged value for numeric goals", () => {
    const g = goal({ targetValue: 12, progress: [{ date: "2026-03-01", value: 2, note: "" }, { date: "2026-09-01", value: 6, note: "" }, { date: "2026-05-01", value: 4, note: "" }] });
    expect(currentValue(g)).toBe(6);
    expect(lifeGoalProgress(g, T)).toMatchObject({ kind: "numeric", percent: 50, remaining: 6 });
  });
  it("caps at 100 percent", () => {
    expect(lifeGoalProgress(goal({ targetValue: 5, progress: [{ date: T, value: 9, note: "" }] }), T).percent).toBe(100);
  });
  it("falls back to milestones", () => {
    const g = goal({ milestones: [{ id: "1", title: "a", done: true }, { id: "2", title: "b", done: false }, { id: "3", title: "c", done: false }] });
    expect(lifeGoalProgress(g, T)).toMatchObject({ kind: "milestones", percent: 33, milestonesDone: 1, milestonesTotal: 3 });
  });
  it("linked savings progress is verified and ignores self-reported values", () => {
    const g = goal({ type: "financial", linkedSavingsGoalId: "s", targetValue: 10, progress: [{ date: T, value: 10, note: "" }] });
    const p = lifeGoalProgress(g, T, { contributedMinor: 25_000, targetMinor: 100_000 });
    expect(p).toMatchObject({ kind: "verified-savings", percent: 25, current: 25_000, remaining: 75_000 });
  });
  it("flags overdue only while unfinished", () => {
    expect(lifeGoalProgress(goal({ deadline: "2026-12-01" }), T).overdue).toBe(true);
    expect(lifeGoalProgress(goal({ deadline: "2026-12-01", status: "completed" }), T).overdue).toBe(false);
    expect(lifeGoalProgress(goal({ deadline: "2026-12-20" }), T)).toMatchObject({ overdue: false, daysLeft: 5 });
  });
  it("reports no percentage when nothing measurable exists", () => {
    expect(lifeGoalProgress(goal(), T)).toMatchObject({ kind: "none", percent: null });
  });
});
