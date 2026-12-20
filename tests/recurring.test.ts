import { describe, expect, it } from "vitest";
import { validateTransaction } from "@/features/finance/ledger";
import type { Account } from "@/features/finance/types";
import { buildRecord, dueOccurrences, nextOccurrence, occurrenceDates, recurringTxId } from "@/features/recurring/schedule";
import type { Recurring } from "@/features/recurring/types";

const rec = (o: Partial<Recurring> = {}): Recurring => ({ id: "r1", ownerId: "u", type: "expense", amountMinor: 440000, currency: "NGN", accountId: "a", categoryId: "subscriptions", description: "Netflix", notes: "", frequency: "monthly", startDate: "2026-09-03", endDate: null, skipThrough: null, active: true, createdAt: 0, updatedAt: 0, ...o });

describe("occurrence dates", () => {
  it("monthly repeats on the same day", () => { expect(occurrenceDates(rec(), "2026-12-15")).toEqual(["2026-09-03", "2026-10-03", "2026-11-03", "2026-12-03"]); });
  it("month-end days clamp to the last day of shorter months and recover", () => {
    expect(occurrenceDates(rec({ startDate: "2026-01-31" }), "2026-05-31")).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  });
  it("weekly steps seven days; yearly handles 29 February", () => {
    expect(occurrenceDates(rec({ frequency: "weekly", startDate: "2026-12-01" }), "2026-12-22")).toEqual(["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"]);
    expect(occurrenceDates(rec({ frequency: "yearly", startDate: "2024-02-29" }), "2028-03-01")).toEqual(["2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  });
  it("stops at the end date and never starts before the start date", () => {
    expect(occurrenceDates(rec({ endDate: "2026-10-31" }), "2026-12-15")).toEqual(["2026-09-03", "2026-10-03"]);
    expect(occurrenceDates(rec({ startDate: "2027-01-01" }), "2026-12-15")).toEqual([]);
  });
});

describe("due occurrences", () => {
  it("lists everything unrecorded up to today", () => {
    expect(dueOccurrences(rec(), new Set(), "2026-12-15")).toHaveLength(4);
  });
  it("excludes recorded occurrences by their deterministic id", () => {
    const recorded = new Set([recurringTxId("r1", "2026-09-03"), recurringTxId("r1", "2026-10-03")]);
    expect(dueOccurrences(rec(), recorded, "2026-12-15")).toEqual(["2026-11-03", "2026-12-03"]);
  });
  it("skipThrough drops that day and earlier", () => {
    expect(dueOccurrences(rec({ skipThrough: "2026-11-03" }), new Set(), "2026-12-15")).toEqual(["2026-12-03"]);
  });
  it("paused items have nothing due and no next date", () => {
    const p = rec({ active: false });
    expect(dueOccurrences(p, new Set(), "2026-12-15")).toEqual([]);
    expect(nextOccurrence(p, "2026-12-15")).toBeNull();
  });
  it("finds the next future date, and none after the end date", () => {
    expect(nextOccurrence(rec(), "2026-12-15")).toBe("2027-01-03");
    expect(nextOccurrence(rec({ endDate: "2026-12-31" }), "2026-12-15")).toBeNull();
  });
});

describe("recording an occurrence", () => {
  const acct: Account = { id: "a", ownerId: "u", name: "GTBank", type: "bank", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: 0, updatedAt: 0 };
  it("produces a valid, idempotent transaction dated to the occurrence", () => {
    const t = buildRecord(rec(), "2026-12-03", "u", "Africa/Lagos", 5);
    expect(t).toMatchObject({ id: "rec_r1_2026-12-03", type: "expense", amountMinor: 440000, categoryId: "subscriptions", status: "posted" });
    expect(validateTransaction(t, [acct], "u").ok).toBe(true);
    expect(buildRecord(rec(), "2026-12-03", "u", "Africa/Lagos", 99).id).toBe(t.id);
  });
  it("transfers carry a destination and no category", () => {
    const t = buildRecord(rec({ type: "transfer", destinationAccountId: "b", categoryId: "food" }), "2026-12-03", "u", "Africa/Lagos", 5);
    expect(t.destinationAccountId).toBe("b"); expect(t.categoryId).toBeUndefined();
  });
});
