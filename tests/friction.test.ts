import { describe, expect, it } from "vitest";
import { detectFriction, fixesFor } from "@/features/friction/detect";
import type { Obstacle } from "@/features/friction/types";
import { addDays } from "@/features/habits/keys";
import { logId, type Habit, type HabitLog } from "@/features/habits/types";

const TODAY = "2026-12-15"; // Tuesday; week starts 2026-12-14
const habit = (o: Partial<Habit> = {}): Habit => ({ id: "h", ownerId: "u", name: "Read", description: "", category: "Learning", target: null, unit: "", startDate: "2026-11-01", endDate: null, schedule: [{ from: "2026-11-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }], pauses: [], status: "active", linkedGoalId: null, minimum: null, createdAt: 0, updatedAt: 0, ...o });
const logs = (dates: string[], value: number | null = null): HabitLog[] => dates.map((date) => ({ id: logId("h", date), ownerId: "u", habitId: "h", date, value, note: "", createdAt: 0, updatedAt: 0 }));
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe("friction detection", () => {
  it("finds nothing for a habit that is going well", () => {
    expect(detectFriction([habit()], logs(days("2026-11-16", 30)), [], TODAY)).toEqual([]);
  });
  it("flags two or more misses in the last week, naming the count", () => {
    const l = logs([...days("2026-11-16", 24), "2026-12-13", "2026-12-14"]); // missed 8..12 Dec, back on the 13th
    const f = detectFriction([habit()], l, [], TODAY);
    expect(f[0]).toMatchObject({ kind: "missed" });
    expect(f[0]!.missed).toBeGreaterThanOrEqual(2);
  });
  it("one miss is not enough", () => {
    const l = logs(days("2026-11-16", 30).filter((d) => d !== "2026-12-10"));
    expect(detectFriction([habit()], l, [], TODAY)).toEqual([]);
  });
  it("flags a habit with nothing logged for a week as returning, without catch-up language", () => {
    const f = detectFriction([habit()], logs(days("2026-11-01", 20)), [], TODAY);
    expect(f[0]).toMatchObject({ kind: "returning" });
    expect(f[0]!.detail).toMatch(/no catching up/i);
  });
  it("new habits (under a week old) are left alone", () => {
    expect(detectFriction([habit({ startDate: "2026-12-12" })], [], [], TODAY)).toEqual([]);
  });
  it("detects a target that is usually missed while something is usually logged, and suggests the typical amount from the user's own logs", () => {
    const h = habit({ target: 30, unit: "min" });
    const l = logs(days("2026-11-16", 29), 12); // 12 of 30 every day
    const f = detectFriction([h], l, [], TODAY);
    expect(f[0]).toMatchObject({ kind: "target", suggestedTarget: 12 });
  });
  it("skips paused and archived habits", () => {
    expect(detectFriction([habit({ pauses: [{ from: "2026-12-01", to: null }] }), habit({ id: "z", status: "archived" })], [], [], TODAY)).toEqual([]);
  });
  it("attaches this week's answer when there is one", () => {
    const o: Obstacle = { id: "h_2026-12-14", ownerId: "u", habitId: "h", weekStart: "2026-12-14", reason: "busy", note: "", createdAt: 0, updatedAt: 0 };
    const f = detectFriction([habit()], logs(days("2026-11-01", 20)), [o], TODAY);
    expect(f[0]!.answered?.reason).toBe("busy");
  });
});

describe("fixes for each obstacle", () => {
  it("offers a minimum version for busy, tired and too-big days", () => {
    for (const r of ["busy", "tired", "too_big"] as const) expect(fixesFor(r, habit()).map((x) => x.type)).toContain("minimum");
  });
  it("suggests pausing when away, and honest advice (not a fake reminder) when forgetful", () => {
    expect(fixesFor("away", habit()).map((x) => x.type)).toEqual(["pause7"]);
    const forgot = fixesFor("forgot", habit());
    expect(forgot[0]!.type).toBe("stack");
    expect(forgot[0]!.why).toMatch(/can't send reminders yet/);
  });
  it("labels the minimum action by whether one exists", () => {
    expect(fixesFor("busy", habit({ minimum: { label: "2 pages", target: null } }))[0]!.label).toMatch(/Use the minimum/);
    expect(fixesFor("busy", habit())[0]!.label).toMatch(/Add a minimum/);
  });
});
