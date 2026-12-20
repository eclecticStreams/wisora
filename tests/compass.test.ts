import { describe, expect, it } from "vitest";
import { buildCompass, type CompassInput } from "@/features/compass/build";
import { zonedToEpoch } from "@/features/finance/dates";
import type { Account, Budget, Transaction } from "@/features/finance/types";
import type { LifeGoal } from "@/features/goals/types";
import type { Habit } from "@/features/habits/types";
import type { Note } from "@/features/notes/types";

const TZ = "Africa/Lagos", NOW = zonedToEpoch(2026, 12, 15, TZ, 10), TODAY = "2026-12-15";
const habit = (id: string, o: Partial<Habit> = {}): Habit => ({ id, ownerId: "u", name: id, description: "", category: "Other", target: null, unit: "", startDate: "2026-12-01", endDate: null, schedule: [{ from: "2026-12-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }], pauses: [], status: "active", linkedGoalId: null, minimum: null, createdAt: 0, updatedAt: 0, ...o });
const base: CompassInput = { habits: [], logs: [], notes: [], obstacles: [], recurring: [], budgets: [], savings: [], lifeGoals: [], transactions: [], accounts: [], today: TODAY, now: NOW, timezone: TZ, currency: "NGN", hidden: new Set() };
const acct: Account = { id: "a", ownerId: "u", name: "Cash", type: "cash", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: 0, updatedAt: 0 };
const spend = (amountMinor: number): Transaction => ({ id: "t", ownerId: "u", type: "expense", amountMinor, currency: "NGN", accountId: "a", categoryId: "food", occurredAt: NOW, description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0 });
const budget: Budget = { id: "b", ownerId: "u", name: "Food", categoryId: "food", amountMinor: 100_000, currency: "NGN", period: "monthly", startAt: null, endAt: null, warnPct: 80, archived: false, createdAt: 0, updatedAt: 0 };
const note = (o: Partial<Note>): Note => ({ id: "n", ownerId: "u", kind: "reminder", text: "Call the landlord", remindOn: TODAY, done: false, createdAt: 0, updatedAt: 0, ...o });
const goal = (o: Partial<LifeGoal>): LifeGoal => ({ id: "g", ownerId: "u", name: "Read 12", description: "", type: "learning", targetValue: 10, unit: "", startDate: "2026-01-01", deadline: null, priority: "medium", status: "active", milestones: [], progress: [], linkedSavingsGoalId: null, createdAt: 0, updatedAt: 0, ...o });

describe("Daily Compass", () => {
  it("is marked empty for a brand-new user and has no invented content", () => {
    const c = buildCompass(base);
    expect(c.empty).toBe(true);
    expect(c.priorities).toEqual([]); expect(c.smallest).toBeNull();
  });
  it("ranks reminders, then over-budget, then late goals, then habits", () => {
    const c = buildCompass({ ...base, accounts: [acct], habits: [habit("walk", { startDate: "2026-12-10" })], notes: [note({})], budgets: [budget], transactions: [spend(150_000)], lifeGoals: [goal({ deadline: "2026-12-01" })] });
    expect(c.priorities.map((p) => p.kind)).toEqual(["reminder", "budget", "goal", "habit"]);
  });
  it("caps the list at five", () => {
    const c = buildCompass({ ...base, habits: ["a", "b", "c", "d", "e", "f", "g"].map((id) => habit(id)) });
    expect(c.priorities).toHaveLength(5);
  });
  it("future reminders and finished reminders do not appear", () => {
    const c = buildCompass({ ...base, notes: [note({ remindOn: "2026-12-20" }), note({ id: "m", done: true })] });
    expect(c.priorities).toEqual([]);
  });
  it("smallest step prefers a minimum version, otherwise a yes/no habit", () => {
    const withMin = buildCompass({ ...base, habits: [habit("read", { minimum: { label: "Read 2 pages", target: null } }), habit("walk")] });
    expect(withMin.smallest?.title).toBe("Just do the minimum: Read 2 pages");
    expect(withMin.smallest?.habitId).toBe("read");
    const plain = buildCompass({ ...base, habits: [habit("walk"), habit("run", { target: 30, unit: "min" })] });
    expect(plain.smallest?.habitId).toBe("walk");
  });
  it("falls back to recording spending, then nothing when caught up", () => {
    expect(buildCompass({ ...base, accounts: [acct] }).smallest?.kind).toBe("record");
    expect(buildCompass({ ...base, accounts: [acct], transactions: [spend(100)] }).smallest).toBeNull();
  });
  it("dismissed and postponed actions disappear from the list and from the smallest step", () => {
    const habits = [habit("walk", { startDate: "2026-12-10" }), habit("read", { startDate: "2026-12-10" })];
    const c = buildCompass({ ...base, habits, hidden: new Set(["habit:walk"]) });
    expect(c.priorities.map((p) => p.habitId)).toEqual(["read"]);
    expect(c.smallest?.habitId).toBe("read");
  });
  it("flags a streak at risk with its length", () => {
    const logs = Array.from({ length: 8 }, (_, i) => { const d = `2026-12-${String(7 + i).padStart(2, "0")}`; return { id: `walk_${d}`, ownerId: "u", habitId: "walk", date: d, value: null, note: "", createdAt: 0, updatedAt: 0 }; }).filter((l) => l.date <= "2026-12-14");
    const c = buildCompass({ ...base, habits: [habit("walk")], logs });
    expect(c.priorities[0]!.why).toMatch(/8-day streak/);
  });
  it("summarises where you are, with figures only from records", () => {
    const c = buildCompass({ ...base, accounts: [acct], habits: [habit("walk")], transactions: [spend(5_000)] });
    expect(c.where.find((w) => w.label === "Habits today")?.value).toBe("0 of 1 done");
    expect(c.where.find((w) => w.label === "This month")?.value).toContain("₦50.00 out");
  });
});

describe("Compass and Friction Detector", () => {
  it("asks what got in the way of a habit that has gone quiet, and stops once answered", () => {
    const h = habit("read", { startDate: "2026-10-01", schedule: [{ from: "2026-10-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }] });
    const asks = buildCompass({ ...base, habits: [h] });
    expect(asks.priorities.some((p) => p.id === "friction:read")).toBe(true);
    const answered = buildCompass({ ...base, habits: [h], obstacles: [{ id: "read_2026-12-14", ownerId: "u", habitId: "read", weekStart: "2026-12-14", reason: "busy", note: "", createdAt: 0, updatedAt: 0 }] });
    expect(answered.priorities.some((p) => p.id === "friction:read")).toBe(false);
  });
});

describe("Compass and recurring items", () => {
  it("surfaces due recurring items, never recording them itself, and stops once recorded", () => {
    const r = { id: "rent", ownerId: "u", type: "expense" as const, amountMinor: 6_000_000, currency: "NGN", accountId: "a", description: "Rent", notes: "", frequency: "monthly" as const, startDate: "2026-12-05", endDate: null, skipThrough: null, active: true, createdAt: 0, updatedAt: 0 };
    const c = buildCompass({ ...base, accounts: [acct], recurring: [r] });
    expect(c.priorities.find((p) => p.id === "recurring:due")?.title).toBe("1 recurring item is due");
    const paid = { ...spend(6_000_000), id: "rec_rent_2026-12-05" };
    expect(buildCompass({ ...base, accounts: [acct], recurring: [r], transactions: [paid] }).priorities.some((p) => p.id === "recurring:due")).toBe(false);
  });
});
