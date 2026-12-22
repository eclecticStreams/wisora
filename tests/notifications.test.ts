import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, deriveNotifications } from "@/features/notifications/derive";
import { zonedToEpoch } from "@/features/finance/dates";
import type { Budget, Transaction } from "@/features/finance/types";
import type { LifeGoal } from "@/features/goals/types";
import type { Habit } from "@/features/habits/types";

const TZ = "Africa/Lagos", NOW = zonedToEpoch(2026, 12, 15, TZ, 10), TODAY = "2026-12-15";
const habit: Habit = { id: "h", ownerId: "u", name: "Read", description: "", category: "Learning", target: null, unit: "", startDate: "2026-12-01", endDate: null, schedule: [{ from: "2026-12-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }], pauses: [], status: "active", linkedGoalId: null, createdAt: 0, updatedAt: 0 };
const budget: Budget = { id: "b", ownerId: "u", name: "Food", categoryId: "food", amountMinor: 100_000, currency: "NGN", period: "monthly", startAt: null, endAt: null, warnPct: 80, archived: false, createdAt: 0, updatedAt: 0 };
const spend = (amountMinor: number): Transaction => ({ id: "t", ownerId: "u", type: "expense", amountMinor, currency: "NGN", accountId: "a", categoryId: "food", occurredAt: NOW, description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0 });
const goal = (o: Partial<LifeGoal>): LifeGoal => ({ id: "g", ownerId: "u", name: "Read 12", description: "", type: "learning", targetValue: 10, unit: "", startDate: "2026-01-01", deadline: null, priority: "medium", status: "active", milestones: [], progress: [], linkedSavingsGoalId: null, createdAt: 0, updatedAt: 0, ...o });
const base = { habits: [], logs: [], budgets: [], savings: [], lifeGoals: [], transactions: [], today: TODAY, now: NOW, timezone: TZ, prefs: DEFAULT_PREFS };

describe("derived notifications", () => {
  it("is empty when nothing needs attention", () => { expect(deriveNotifications(base)).toEqual([]); });
  it("lists open habits and stops once done", () => {
    expect(deriveNotifications({ ...base, habits: [habit] })[0]).toMatchObject({ id: "habits-today", title: "1 habit still open today" });
    const log = { id: `h_${TODAY}`, ownerId: "u", habitId: "h", date: TODAY, value: null, note: "", createdAt: 0, updatedAt: 0 };
    expect(deriveNotifications({ ...base, habits: [habit], logs: [log] })).toEqual([]);
  });
  it("flags warning and over-budget states", () => {
    expect(deriveNotifications({ ...base, budgets: [budget], transactions: [spend(85_000)] })[0]!.title).toMatch(/85% of its budget/);
    expect(deriveNotifications({ ...base, budgets: [budget], transactions: [spend(120_000)] })[0]!.title).toMatch(/over budget/);
    expect(deriveNotifications({ ...base, budgets: [budget], transactions: [spend(10_000)] })).toEqual([]);
  });
  it("flags goals due within a week or overdue, but not finished ones", () => {
    expect(deriveNotifications({ ...base, lifeGoals: [goal({ deadline: "2026-12-18" })] })[0]!.title).toMatch(/due in 3 days/);
    expect(deriveNotifications({ ...base, lifeGoals: [goal({ deadline: "2026-12-01" })] })[0]!.title).toMatch(/past its deadline/);
    expect(deriveNotifications({ ...base, lifeGoals: [goal({ deadline: "2026-12-18", progress: [{ date: TODAY, value: 10, note: "" }] })] })).toEqual([]);
    expect(deriveNotifications({ ...base, lifeGoals: [goal({ deadline: "2027-03-01" })] })).toEqual([]);
  });
  it("respects category preferences", () => {
    const all = { ...base, habits: [habit], budgets: [budget], transactions: [spend(120_000)] };
    expect(deriveNotifications({ ...all, prefs: { habits: false, budgets: true, goals: true } }).map((n) => n.category)).toEqual(["budgets"]);
    expect(deriveNotifications({ ...all, prefs: { habits: false, budgets: false, goals: false } })).toEqual([]);
  });
});
