import { describe, expect, it } from "vitest";
import { csvCell, transactionsToCsv } from "@/features/account/export";
import type { Account, Transaction } from "@/features/finance/types";

const acc = (id: string, name: string): Account => ({ id, ownerId: "u", name, type: "bank", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: 0, updatedAt: 0 });
const tx = (o: Partial<Transaction>): Transaction => ({ id: "1", ownerId: "u", type: "expense", amountMinor: 125050, currency: "NGN", accountId: "a", occurredAt: Date.UTC(2026, 11, 15, 10), description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0, ...o });

describe("CSV export", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell('Rice, "jollof"')).toBe('"Rice, ""jollof"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell("plain")).toBe("plain");
  });
  it("neutralises spreadsheet formula injection", () => {
    for (const bad of ["=SUM(A1)", "+1", "-1+2", "@cmd", "\tx"]) expect(csvCell(bad).replace(/^"/, "").startsWith("'")).toBe(true);
  });
  it("writes decimal amounts without floating point and resolves account names", () => {
    const csv = transactionsToCsv([tx({ description: "Lunch", categoryId: "food" }), tx({ id: "2", type: "transfer", destinationAccountId: "b", amountMinor: 5, occurredAt: Date.UTC(2026, 11, 16) })], [acc("a", "GTBank"), acc("b", "Cash")], "Africa/Lagos");
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Date,Type,Amount,Currency,Account,To account,Category,Description,Notes");
    expect(lines[1]).toBe("2026-12-15,expense,1,250.50,NGN,GTBank,,Food,Lunch,".replace("1,250.50", '"1,250.50"'));
    expect(lines[2]).toContain("transfer,0.05,NGN,GTBank,Cash,");
  });
});
