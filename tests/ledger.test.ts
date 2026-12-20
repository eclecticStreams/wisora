import { describe, expect, it } from "vitest";
import {
  computeBalances, spendingByCategory, summarisePeriod, totalsByCurrency,
  validateTransaction, wouldOverdraw, type AccountRecord, type TransactionRecord,
} from "@/features/finance/ledger";

const U = "user1";
const acc = (id: string, openingBalanceMinor: number, extra: Partial<AccountRecord> = {}): AccountRecord =>
  ({ id, ownerId: U, currency: "NGN", openingBalanceMinor, ...extra });
const tx = (t: Partial<TransactionRecord> & Pick<TransactionRecord, "id" | "type" | "amountMinor" | "accountId">): TransactionRecord =>
  ({ ownerId: U, currency: "NGN", occurredAt: 1000, ...t });

const accounts = [acc("opay", 100_000), acc("gtb", 50_000)];

describe("balances", () => {
  it("applies income, expense and transfer to the right accounts", () => {
    const b = computeBalances(accounts, [
      tx({ id: "1", type: "income", amountMinor: 20_000, accountId: "opay" }),
      tx({ id: "2", type: "expense", amountMinor: 5_000, accountId: "opay" }),
      tx({ id: "3", type: "transfer", amountMinor: 10_000, accountId: "opay", destinationAccountId: "gtb" }),
    ]);
    expect(b.get("opay")).toBe(105_000);
    expect(b.get("gtb")).toBe(60_000);
  });
  it("transfers never change the combined total", () => {
    const before = totalsByCurrency(accounts, computeBalances(accounts, []));
    const txs = [tx({ id: "t", type: "transfer", amountMinor: 33_333, accountId: "opay", destinationAccountId: "gtb" })];
    const after = totalsByCurrency(accounts, computeBalances(accounts, txs));
    expect(after).toEqual(before);
  });
  it("editing or deleting is just recomputation from the ledger", () => {
    const original = [tx({ id: "1", type: "expense", amountMinor: 8_000, accountId: "opay" })];
    expect(computeBalances(accounts, original).get("opay")).toBe(92_000);
    const edited = [{ ...original[0]!, amountMinor: 3_000 }];
    expect(computeBalances(accounts, edited).get("opay")).toBe(97_000);
    expect(computeBalances(accounts, []).get("opay")).toBe(100_000);
  });
  it("ignores scheduled and void transactions", () => {
    const b = computeBalances(accounts, [
      tx({ id: "1", type: "expense", amountMinor: 1_000, accountId: "opay", status: "scheduled" }),
      tx({ id: "2", type: "expense", amountMinor: 2_000, accountId: "opay", status: "void" }),
    ]);
    expect(b.get("opay")).toBe(100_000);
  });
  it("throws on unknown accounts and incomplete transfers", () => {
    expect(() => computeBalances(accounts, [tx({ id: "x", type: "income", amountMinor: 1, accountId: "nope" })])).toThrow();
    expect(() => computeBalances(accounts, [tx({ id: "x", type: "transfer", amountMinor: 1, accountId: "opay" })])).toThrow();
  });
  it("keeps currencies separate and skips archived accounts", () => {
    const multi = [acc("a", 100), acc("b", 200, { currency: "USD" }), acc("c", 999, { archived: true })];
    expect(totalsByCurrency(multi, computeBalances(multi, []))).toEqual({ NGN: 100, USD: 200 });
  });
});

describe("period summaries", () => {
  const txs = [
    tx({ id: "1", type: "income", amountMinor: 100_000, accountId: "opay", occurredAt: 10 }),
    tx({ id: "2", type: "expense", amountMinor: 30_000, accountId: "opay", occurredAt: 20, categoryId: "food" }),
    tx({ id: "3", type: "expense", amountMinor: 10_000, accountId: "opay", occurredAt: 30, categoryId: "food" }),
    tx({ id: "4", type: "transfer", amountMinor: 50_000, accountId: "opay", destinationAccountId: "gtb", occurredAt: 25 }),
    tx({ id: "5", type: "expense", amountMinor: 999, accountId: "opay", occurredAt: 500 }),
  ];
  it("excludes transfers and out-of-range items", () => {
    expect(summarisePeriod(txs, "NGN", 0, 100)).toEqual({ incomeMinor: 100_000, expenseMinor: 40_000, netMinor: 60_000 });
  });
  it("groups spending by category", () => {
    expect(spendingByCategory(txs, "NGN", 0, 100)).toEqual({ food: 40_000 });
  });
  it("does not mix currencies", () => {
    expect(summarisePeriod(txs, "USD", 0, 100)).toEqual({ incomeMinor: 0, expenseMinor: 0, netMinor: 0 });
  });
});

describe("validation", () => {
  it("accepts a valid transfer", () => {
    const t = tx({ id: "1", type: "transfer", amountMinor: 100, accountId: "opay", destinationAccountId: "gtb" });
    expect(validateTransaction(t, accounts, U).ok).toBe(true);
  });
  it("rejects foreign owners, foreign accounts, bad amounts and currency mismatch", () => {
    const foreign = [acc("x", 0, { ownerId: "other" })];
    expect(validateTransaction(tx({ id: "1", type: "income", amountMinor: 100, accountId: "x" }), foreign, U).ok).toBe(false);
    expect(validateTransaction({ ...tx({ id: "1", type: "income", amountMinor: 100, accountId: "opay" }), ownerId: "other" }, accounts, U).ok).toBe(false);
    expect(validateTransaction(tx({ id: "1", type: "income", amountMinor: 0, accountId: "opay" }), accounts, U).ok).toBe(false);
    expect(validateTransaction(tx({ id: "1", type: "income", amountMinor: 1.5, accountId: "opay" }), accounts, U).ok).toBe(false);
    expect(validateTransaction(tx({ id: "1", type: "income", amountMinor: 5, accountId: "opay", currency: "USD" }), accounts, U).ok).toBe(false);
  });
  it("rejects malformed transfers", () => {
    const same = tx({ id: "1", type: "transfer", amountMinor: 5, accountId: "opay", destinationAccountId: "opay" });
    expect(validateTransaction(same, accounts, U).ok).toBe(false);
    expect(validateTransaction(tx({ id: "1", type: "transfer", amountMinor: 5, accountId: "opay" }), accounts, U).ok).toBe(false);
    expect(validateTransaction(tx({ id: "1", type: "expense", amountMinor: 5, accountId: "opay", destinationAccountId: "gtb" }), accounts, U).ok).toBe(false);
  });
  it("rejects archived accounts", () => {
    const arch = [acc("a", 0, { archived: true })];
    expect(validateTransaction(tx({ id: "1", type: "income", amountMinor: 5, accountId: "a" }), arch, U).ok).toBe(false);
  });
  it("detects overdrafts only when negatives are not allowed", () => {
    const big = tx({ id: "n", type: "expense", amountMinor: 200_000, accountId: "opay" });
    expect(wouldOverdraw(big, accounts, [])).toBe(true);
    expect(wouldOverdraw(big, [acc("opay", 100_000, { allowNegative: true }), accounts[1]!], [])).toBe(false);
  });
});
