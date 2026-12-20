import { describe, expect, it } from "vitest";
import { loadReport } from "@/features/balance/load";
import { addDays } from "@/features/habits/keys";
import { logId, type Habit, type HabitLog } from "@/features/habits/types";
import { zonedToEpoch } from "@/features/finance/dates";
import type { LifeGoal } from "@/features/goals/types";
import { periodRange, periodStart, recommend, shiftPeriod, snapshot, type SnapshotInput } from "@/features/review/snapshot";
import type { Account, Transaction } from "@/features/finance/types";

const TZ = "Africa/Lagos", TODAY = "2026-12-15", NOW = zonedToEpoch(2026, 12, 15, TZ, 10);
const habit = (id: string, o: Partial<Habit> = {}): Habit => ({ id, ownerId: "u", name: id, description: "", category: "Other", target: null, unit: "", startDate: "2026-10-01", endDate: null, schedule: [{ from: "2026-10-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }], pauses: [], status: "active", linkedGoalId: null, minimum: null, createdAt: 0, updatedAt: 0, ...o });
const logs = (id: string, dates: string[]): HabitLog[] => dates.map((date) => ({ id: logId(id, date), ownerId: "u", habitId: id, date, value: null, note: "", createdAt: 0, updatedAt: 0 }));
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const goal = (o: Partial<LifeGoal> = {}): LifeGoal => ({ id: "g", ownerId: "u", name: "Read 12", description: "", type: "learning", targetValue: 12, unit: "books", startDate: "2026-01-01", deadline: null, priority: "medium", status: "active", milestones: [], progress: [], linkedSavingsGoalId: null, createdAt: 0, updatedAt: 0, ...o });
const acct: Account = { id: "a", ownerId: "u", name: "Cash", type: "cash", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: 0, updatedAt: 0 };
const tx = (type: "income" | "expense", amountMinor: number, date: string): Transaction => ({ id: date + type, ownerId: "u", type, amountMinor, currency: "NGN", accountId: "a", occurredAt: zonedToEpoch(+date.slice(0, 4), +date.slice(5, 7), +date.slice(8, 10), TZ, 12), description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0 });
const base: SnapshotInput = { habits: [], logs: [], lifeGoals: [], savings: [], transactions: [], accounts: [acct], today: TODAY, timezone: TZ, currency: "NGN" };

describe("review periods", () => {
  it("snaps to day, Monday-start week, and calendar month, and shifts", () => {
    expect(periodStart("week", "2026-12-15")).toBe("2026-12-14");
    expect(periodRange("week", "2026-12-14")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(periodRange("month", "2026-02-01")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(shiftPeriod("week", "2026-12-14", -1)).toBe("2026-12-07");
    expect(shiftPeriod("month", "2026-12-01", 1)).toBe("2027-01-01");
    expect(shiftPeriod("day", "2026-12-01", -1)).toBe("2026-11-30");
  });
});

describe("review snapshot", () => {
  const input: SnapshotInput = { ...base, habits: [habit("read"), habit("walk")], logs: [...logs("read", days("2026-12-07", 7)), ...logs("walk", ["2026-12-07", "2026-12-08"])],
    transactions: [tx("income", 500000, "2026-12-08"), tx("expense", 200000, "2026-12-09"), tx("expense", 999, "2026-12-30")], lifeGoals: [goal({ progress: [{ date: "2026-12-09", value: 4, note: "" }, { date: "2026-12-12", value: 5, note: "" }] })] };
  const s = snapshot(input, "week", "2026-12-07");
  it("counts habit completions only inside the period", () => {
    expect(s.habits.find((h) => h.id === "read")).toMatchObject({ done: 7, scheduled: 7, rate: 100 });
    expect(s.habits.find((h) => h.id === "walk")).toMatchObject({ done: 2, scheduled: 7, rate: 29 });
  });
  it("sums money inside the period only", () => { expect(s.money).toMatchObject({ incomeMinor: 500000, expenseMinor: 200000, netMinor: 300000, count: 2 }); });
  it("reports goal progress logged in the period", () => { expect(s.goals[0]).toMatchObject({ entries: 2, latest: 5 }); });
  it("leaves out the current unfinished day from habit counts", () => {
    const cur = snapshot({ ...input, logs: [] }, "day", TODAY);
    expect(cur.habits).toEqual([]);
  });
  it("recommends from the user's own numbers", () => {
    const r = recommend(s, input, "week").join(" ");
    expect(r).toMatch(/“walk” was done 2 of 7/);
    expect(r).toMatch(/“read” is going well/);
  });
  it("says so when there is nothing to base advice on", () => {
    const empty = snapshot({ ...base, accounts: [] }, "week", "2026-12-07");
    expect(recommend(empty, { ...base, accounts: [] }, "week")).toEqual(["Not enough was recorded in this period to suggest changes."]);
  });
  it("flags a goal with no logged progress, and net-negative spending", () => {
    const i2: SnapshotInput = { ...base, transactions: [tx("expense", 100000, "2026-12-09")], lifeGoals: [goal()] };
    const r = recommend(snapshot(i2, "week", "2026-12-07"), i2, "week").join(" ");
    expect(r).toMatch(/No progress was logged for “Read 12”/);
    expect(r).toMatch(/more than recorded income/);
  });
});

describe("Life Load Balancer", () => {
  const L = (o: Partial<Parameters<typeof loadReport>[0]> = {}) => loadReport({ habits: [], logs: [], lifeGoals: [], savings: [], transactions: [], today: TODAY, now: NOW, ...o });
  it("is unknown with nothing recorded", () => { expect(L().level).toBe("unknown"); });
  it("is heavy when plans outpace follow-through", () => {
    const hs = [habit("a"), habit("b")]; // 14 planned a week
    const r = L({ habits: hs, logs: [...logs("a", days("2026-11-24", 6)), ...logs("b", days("2026-11-24", 3))] });
    expect(r.level).toBe("heavy");
    expect(r.weeklyPlanned).toBe(14);
    expect(r.reasons[0]).toMatch(/plan about 14 habit actions a week/);
    expect(r.struggling.map((s) => s.id)).toEqual(expect.arrayContaining(["a", "b"]));
  });
  it("is light when follow-through is strong and the plan is modest", () => {
    const r = L({ habits: [habit("a")], logs: logs("a", days("2026-11-01", 44)) });
    expect(r).toMatchObject({ level: "light", rate: 100 });
  });
  it("is heavy with four high-priority goals, or three deadlines in two weeks", () => {
    expect(L({ lifeGoals: ["1", "2", "3", "4"].map((id) => goal({ id, priority: "high" })) }).level).toBe("heavy");
    const due = ["1", "2", "3"].map((id) => goal({ id, deadline: "2026-12-20" }));
    const r = L({ lifeGoals: due });
    expect(r.level).toBe("heavy"); expect(r.dueSoon).toHaveLength(3);
  });
  it("suggests pausing idle lower-priority goals and idle habits, never high-priority or imminent ones", () => {
    const r = L({ habits: [habit("idle")], logs: logs("idle", ["2026-10-05"]), lifeGoals: [goal({ id: "old", name: "Old", progress: [{ date: "2026-10-01", value: 1, note: "" }] }), goal({ id: "vip", priority: "high", progress: [] }), goal({ id: "soon", deadline: "2026-12-20" })] });
    const ids = r.pauseCandidates.map((c) => c.id);
    expect(ids).toContain("old"); expect(ids).toContain("idle");
    expect(ids).not.toContain("vip"); expect(ids).not.toContain("soon");
  });
});
