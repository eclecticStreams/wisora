import { describe, expect, it } from "vitest";
import { budgetProgress } from "@/features/finance/budget";
import { goalProgress, contributionsFor } from "@/features/finance/savings";
import { fromDateInput, monthBounds, periodRange, toDateInput, zonedToEpoch } from "@/features/finance/dates";
import type { Budget, SavingsGoal, Transaction } from "@/features/finance/types";

const TZ = "Africa/Lagos"; // UTC+1, no DST
const NOW = zonedToEpoch(2026, 12, 15, TZ, 10);
const mk = (o: Partial<Transaction> & Pick<Transaction, "id" | "type" | "amountMinor">): Transaction => ({
  ownerId: "u", currency: "NGN", accountId: "a", occurredAt: NOW, description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0, ...o });
const budget = (o: Partial<Budget> = {}): Budget => ({ id: "b", ownerId: "u", name: "Food", categoryId: "food", amountMinor: 100_000, currency: "NGN", period: "monthly", startAt: null, endAt: null, warnPct: 80, archived: false, createdAt: 0, updatedAt: 0, ...o });

describe("dates", () => {
  it("Lagos midnight is 23:00 UTC the day before", () => {
    expect(new Date(zonedToEpoch(2026, 12, 1, TZ)).toISOString()).toBe("2026-11-30T23:00:00.000Z");
  });
  it("handles DST zones", () => {
    expect(new Date(zonedToEpoch(2026, 7, 1, "America/New_York")).toISOString()).toBe("2026-07-01T04:00:00.000Z");
    expect(new Date(zonedToEpoch(2026, 12, 1, "America/New_York")).toISOString()).toBe("2026-12-01T05:00:00.000Z");
  });
  it("month, last month, year and week ranges", () => {
    const [a, b] = monthBounds(NOW, TZ);
    expect(toDateInput(a, TZ)).toBe("2026-12-01"); expect(toDateInput(b, TZ)).toBe("2027-01-01");
    expect(toDateInput(periodRange("lastMonth", NOW, TZ)[0], TZ)).toBe("2026-11-01");
    expect(toDateInput(periodRange("year", NOW, TZ)[0], TZ)).toBe("2026-01-01");
    const [w0, w1] = periodRange("week", NOW, TZ); // 15 Dec 2026 is a Tuesday
    expect(toDateInput(w0, TZ)).toBe("2026-12-14"); expect(toDateInput(w1, TZ)).toBe("2026-12-21");
  });
  it("January last-month wraps the year", () => {
    const jan = zonedToEpoch(2027, 1, 10, TZ, 9);
    expect(toDateInput(periodRange("lastMonth", jan, TZ)[0], TZ)).toBe("2026-12-01");
  });
  it("round-trips date inputs and rejects junk", () => {
    expect(toDateInput(fromDateInput("2026-02-28", TZ)!, TZ)).toBe("2026-02-28");
    expect(fromDateInput("nope", TZ)).toBeNull();
    expect(fromDateInput("2026-13-01", TZ)).toBeNull();
  });
});

describe("budgets", () => {
  const txs = [
    mk({ id: "1", type: "expense", amountMinor: 50_000, categoryId: "food" }),
    mk({ id: "2", type: "expense", amountMinor: 40_000, categoryId: "transport" }),
    mk({ id: "3", type: "income", amountMinor: 999_999, categoryId: "salary" }),
    mk({ id: "4", type: "transfer", amountMinor: 77_000, destinationAccountId: "b" }),
    mk({ id: "5", type: "expense", amountMinor: 5_000, categoryId: "food", occurredAt: zonedToEpoch(2026, 11, 20, TZ) }),
    mk({ id: "6", type: "expense", amountMinor: 1_000, categoryId: "food", currency: "USD" }),
  ];
  it("counts only eligible expenses", () => {
    const p = budgetProgress(budget(), txs, NOW, TZ);
    expect(p).toMatchObject({ spentMinor: 50_000, remainingMinor: 50_000, percent: 50, state: "ok" });
  });
  it("all-category budget excludes income and transfers", () => {
    expect(budgetProgress(budget({ categoryId: null }), txs, NOW, TZ).spentMinor).toBe(90_000);
  });
  it("warns at the threshold and flags overspending", () => {
    expect(budgetProgress(budget({ amountMinor: 60_000 }), txs, NOW, TZ).state).toBe("warning");
    const over = budgetProgress(budget({ amountMinor: 40_000 }), txs, NOW, TZ);
    expect(over.state).toBe("over"); expect(over.remainingMinor).toBe(-10_000);
  });
  it("custom windows are half-open", () => {
    const b = budget({ period: "custom", startAt: zonedToEpoch(2026, 11, 1, TZ), endAt: zonedToEpoch(2026, 12, 1, TZ) });
    expect(budgetProgress(b, txs, NOW, TZ).spentMinor).toBe(5_000);
  });
});

describe("savings goals", () => {
  const goal = (o: Partial<SavingsGoal> = {}): SavingsGoal => ({ id: "g", ownerId: "u", name: "Laptop", description: "", targetMinor: 100_000_00, currency: "NGN", deadlineAt: null, accountId: "sav", status: "active", createdAt: 0, updatedAt: 0, ...o });
  it("counts only transfers tagged to the goal, never income", () => {
    const txs = [
      mk({ id: "1", type: "transfer", amountMinor: 10_000, destinationAccountId: "sav", savingsGoalId: "g" }),
      mk({ id: "2", type: "transfer", amountMinor: 5_000, destinationAccountId: "sav", savingsGoalId: "other" }),
      mk({ id: "3", type: "income", amountMinor: 9_999, savingsGoalId: "g" }),
      mk({ id: "4", type: "transfer", amountMinor: 2_500, destinationAccountId: "sav", savingsGoalId: "g" }),
    ];
    expect(contributionsFor("g", txs)).toBe(12_500);
  });
  it("computes progress and pace", () => {
    const now = zonedToEpoch(2026, 12, 15, TZ);
    const g = goal({ targetMinor: 1_000_000, deadlineAt: now + 10 * 7 * 24 * 3600 * 1000 });
    const p = goalProgress(g, 200_000, now);
    expect(p).toMatchObject({ percent: 20, remainingMinor: 800_000, weeklyMinor: 80_000, reached: false, overdue: false });
    expect(p.monthlyMinor).toBeGreaterThan(p.weeklyMinor!);
  });
  it("handles no deadline, reached and overdue", () => {
    const now = 1_000_000;
    expect(goalProgress(goal(), 0, now).weeklyMinor).toBeNull();
    expect(goalProgress(goal({ targetMinor: 100 }), 150, now)).toMatchObject({ reached: true, percent: 100, remainingMinor: 0 });
    expect(goalProgress(goal({ deadlineAt: 10 }), 0, now).overdue).toBe(true);
  });
});

import { budgetHistory, budgetProgress as bp } from "@/features/finance/budget";
describe("weekly budgets and history", () => {
  const weekly = budget({ period: "weekly", categoryId: null, amountMinor: 20_000, createdAt: zonedToEpoch(2026, 11, 1, TZ) });
  const e = (id: string, y: number, m: number, d: number, amt: number): Transaction => mk({ id, type: "expense", amountMinor: amt, occurredAt: zonedToEpoch(y, m, d, TZ, 12), categoryId: "food" });
  it("weekly window is Monday to Sunday in the user's timezone", () => {
    const p = bp(weekly, [e("a", 2026, 12, 14, 5_000), e("b", 2026, 12, 20, 6_000), e("c", 2026, 12, 21, 9_999), e("d", 2026, 12, 13, 9_999)], NOW, TZ); // NOW is Tue 15 Dec
    expect(p.spentMinor).toBe(11_000); expect(toDateInput(p.from, TZ)).toBe("2026-12-14");
  });
  it("history lists completed weeks newest first, judged on the current amount", () => {
    const h = budgetHistory(weekly, [e("a", 2026, 12, 8, 25_000), e("b", 2026, 12, 1, 5_000), e("c", 2026, 12, 15, 99_000)], NOW, TZ, 3);
    expect(h.map((x) => toDateInput(x.from, TZ))).toEqual(["2026-12-07", "2026-11-30", "2026-11-23"]);
    expect(h[0]).toMatchObject({ spentMinor: 25_000, state: "over" });
    expect(h[1]).toMatchObject({ spentMinor: 5_000, percent: 25, state: "ok" });
  });
  it("monthly history stops at the month the budget was created", () => {
    const m = budget({ createdAt: zonedToEpoch(2026, 10, 20, TZ) });
    const h = budgetHistory(m, [], NOW, TZ, 6);
    expect(h.map((x) => toDateInput(x.from, TZ))).toEqual(["2026-11-01", "2026-10-01"]);
  });
  it("custom budgets have no history", () => { expect(budgetHistory(budget({ period: "custom", startAt: 1, endAt: 2 }), [], NOW, TZ)).toEqual([]); });
});
