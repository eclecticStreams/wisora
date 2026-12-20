import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysInMonth, isDateKey, todayKey, weekStart } from "@/features/habits/keys";
import { computeHabitStats, isDueOn, missedDays, occurrences } from "@/features/habits/streaks";
import { logId, type Habit, type HabitLog, type ScheduleVersion } from "@/features/habits/types";

const sched = (o: Partial<ScheduleVersion> = {}): ScheduleVersion => ({ from: "2026-12-01", frequency: "daily", weekdays: [], weeklyTarget: 3, ...o });
const habit = (o: Partial<Habit> = {}): Habit => ({ id: "h", ownerId: "u", name: "Read", description: "", category: "Learning", target: null, unit: "", startDate: "2026-12-01", endDate: null, schedule: [sched()], pauses: [], status: "active", linkedGoalId: null, createdAt: 0, updatedAt: 0, ...o });
const logs = (dates: string[], value: number | null = null): HabitLog[] => dates.map((date) => ({ id: logId("h", date), ownerId: "u", habitId: "h", date, value, note: "", createdAt: 0, updatedAt: 0 }));
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const TODAY = "2026-12-15"; // Tuesday

describe("date keys", () => {
  it("does calendar maths", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekStart("2026-12-15")).toBe("2026-12-14");
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday belongs to the previous Mon-Sun week
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
    expect(daysInMonth("2026-02-10")).toBe(28);
    expect(isDateKey("2026-02-30")).toBe(false);
  });
  it("derives today in the user's timezone", () => {
    const t = Date.UTC(2026, 11, 14, 23, 30); // 23:30 UTC
    expect(todayKey(t, "Africa/Lagos")).toBe("2026-12-15"); // already tomorrow in Lagos
    expect(todayKey(t, "America/New_York")).toBe("2026-12-14");
  });
});

describe("daily streaks", () => {
  it("counts consecutive completed days; today pending does not break", () => {
    const s = computeHabitStats(habit(), logs(range("2026-12-10", 5)), TODAY); // 10..14 done, today not yet
    expect(s.currentStreak).toBe(5);
  });
  it("includes today once completed", () => {
    expect(computeHabitStats(habit(), logs(range("2026-12-10", 6)), TODAY).currentStreak).toBe(6);
  });
  it("a missed past day resets the current streak but keeps the longest", () => {
    const s = computeHabitStats(habit(), logs(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-06", "2026-12-07"].concat(range("2026-12-10", 6))), TODAY);
    expect(s.longestStreak).toBe(6); expect(s.currentStreak).toBe(6);
    const s2 = computeHabitStats(habit(), logs(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]), TODAY);
    expect(s2.currentStreak).toBe(0); expect(s2.longestStreak).toBe(5);
  });
  it("quantified habits need the target", () => {
    const h = habit({ target: 30, unit: "min" });
    expect(computeHabitStats(h, logs(["2026-12-14"], 20), TODAY).currentStreak).toBe(0);
    expect(computeHabitStats(h, logs(["2026-12-14"], 30), TODAY).currentStreak).toBe(1);
  });
  it("ignores days before the start date", () => {
    const h = habit({ startDate: "2026-12-14" });
    expect(occurrences(h, [], TODAY).map((o) => o.key)).toEqual(["2026-12-14", "2026-12-15"]);
  });
});

describe("weekday schedules", () => {
  const h = habit({ schedule: [sched({ frequency: "weekdays", weekdays: [1, 2, 3, 4, 5] })] });
  it("skips weekends without breaking the streak", () => {
    // Fri 11, (Sat/Sun skipped), Mon 14 done
    const s = computeHabitStats(h, logs(["2026-12-10", "2026-12-11", "2026-12-14"]), TODAY);
    expect(s.currentStreak).toBe(3);
  });
  it("isDueOn follows the weekdays", () => {
    expect(isDueOn(h, "2026-12-12")).toBe(false); // Saturday
    expect(isDueOn(h, "2026-12-14")).toBe(true);
  });
});

describe("weekly targets", () => {
  const h = habit({ startDate: "2026-11-30", schedule: [sched({ from: "2026-11-30", frequency: "weekly", weeklyTarget: 3 })] });
  it("counts consecutive successful weeks; the open week is pending", () => {
    const l = logs(["2026-11-30", "2026-12-02", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09"]); // two met weeks
    const s = computeHabitStats(h, l, TODAY);
    expect(s).toMatchObject({ currentStreak: 2, unit: "weeks", weekProgress: { done: 0, target: 3 } });
  });
  it("a short week breaks the streak once it is over", () => {
    const l = logs(["2026-11-30", "2026-12-07"]); // 1 of 3 in a finished week
    expect(computeHabitStats(h, l, TODAY).currentStreak).toBe(0);
  });
  it("target is capped by available days when part of the week is paused", () => {
    const paused = habit({ ...h, pauses: [{ from: "2026-12-01", to: "2026-12-05" }] }); // only Mon 30 Nov and Sun 6 Dec available, so target caps at 2
    const o = occurrences(paused, logs(["2026-11-30", "2026-12-06"]), TODAY).find((x) => x.key === "2026-11-30")!;
    expect(o.done).toBe(true);
  });
});

describe("pauses, archived and schedule changes", () => {
  it("paused days are neither missed nor counted", () => {
    const h = habit({ pauses: [{ from: "2026-12-05", to: "2026-12-09" }] });
    const s = computeHabitStats(h, logs(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", ...range("2026-12-10", 5)]), TODAY);
    expect(s.currentStreak).toBe(9);
  });
  it("an ongoing pause removes today's obligation", () => {
    const h = habit({ pauses: [{ from: "2026-12-14", to: null }] });
    expect(isDueOn(h, TODAY)).toBe(false);
    expect(computeHabitStats(h, logs(range("2026-12-01", 13)), TODAY).currentStreak).toBe(13);
  });
  it("archived habits are not due", () => { expect(isDueOn(habit({ status: "archived" }), TODAY)).toBe(false); });
  it("schedule changes only affect days from the change onward", () => {
    // Daily until 6 Dec, then weekdays only from 7 Dec (Mon 7 is a weekday; Sat 12 / Sun 13 not scheduled)
    const h = habit({ schedule: [sched(), sched({ from: "2026-12-07", frequency: "weekdays", weekdays: [1, 2, 3, 4, 5] })] });
    const done = [...range("2026-12-01", 6), "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14"];
    const s = computeHabitStats(h, logs(done), TODAY);
    expect(s.currentStreak).toBe(12); expect(s.longestStreak).toBe(12);
  });
  it("end date stops obligations", () => {
    const h = habit({ endDate: "2026-12-05" });
    expect(computeHabitStats(h, logs(range("2026-12-01", 5)), TODAY).currentStreak).toBe(5);
  });
});

describe("consistency and missed days", () => {
  it("reports a realistic rate that excludes the pending day", () => {
    const s = computeHabitStats(habit(), logs(range("2026-12-01", 10)), TODAY); // 1..10 done, 11..14 missed, 15 pending
    expect(s).toMatchObject({ completed: 10, scheduled: 14, rate: 71 });
  });
  it("lists recent missed days without including today", () => {
    expect(missedDays(habit(), logs(range("2026-12-01", 10)), TODAY)).toEqual(["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]);
  });
  it("rate is null before anything has been scheduled", () => {
    expect(computeHabitStats(habit({ startDate: TODAY }), [], TODAY).rate).toBeNull();
  });
});

describe("Minimum Viable Day", () => {
  const quant = habit({ target: 30, unit: "min", minimum: { label: "5 min", target: 5 } });
  it("a minimum-level amount keeps the streak alive and is counted separately", () => {
    const l = [...logs(["2026-12-12", "2026-12-14"], 30), ...logs(["2026-12-13"], 5)];
    const s = computeHabitStats(quant, l, TODAY);
    expect(s.currentStreak).toBe(3);
    expect(s.atMinimum).toBe(1);
  });
  it("below the minimum is only partial progress and does not count", () => {
    expect(computeHabitStats(quant, logs(["2026-12-14"], 4), TODAY).currentStreak).toBe(0);
  });
  it("yes/no habits use the minimum flag on the log", () => {
    const h = habit({ minimum: { label: "Read 2 pages", target: null } });
    const l = [...logs(["2026-12-12", "2026-12-14"]), { ...logs(["2026-12-13"])[0]!, minimum: true }];
    const s = computeHabitStats(h, l, TODAY);
    expect(s).toMatchObject({ currentStreak: 3, atMinimum: 1 });
  });
  it("without a configured minimum, a low amount is not complete", () => {
    expect(computeHabitStats(habit({ target: 30 }), logs(["2026-12-14"], 5), TODAY).currentStreak).toBe(0);
  });
});
