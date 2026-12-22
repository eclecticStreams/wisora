import { describe, expect, it } from "vitest";
import { analyse, median, type AnalysedRow } from "@/features/statements/analyze";
import { suggestCategory } from "@/features/statements/categorize";
import { detectDelimiter, parseCsv } from "@/features/statements/csv";
import { assignIds, buildRecords, matchExisting } from "@/features/statements/import";
import { columnsUsable, detectColumns, detectDateFormat, detectHeader, extractRows, parseAmountMinor, parseDate } from "@/features/statements/parse";
import type { Account, Transaction } from "@/features/finance/types";

describe("CSV reader", () => {
  it("handles quotes, embedded commas, newlines and BOM", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\n"line1\nline2",z')).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["line1\nline2", "z"]]);
  });
  it("detects semicolon and tab delimiters", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\tc\n1\t2\t3")).toBe("\t");
    expect(parseCsv("Date;Amount\n01/12/2026;1.500,00")[1]).toEqual(["01/12/2026", "1.500,00"]);
  });
});

describe("header and column detection", () => {
  const rows = [["GTBank statement"], ["Account: 0123456789"], [], ["Trans Date", "Value Date", "Narration", "Debit", "Credit", "Balance"], ["01/12/2026", "01/12/2026", "POS Shoprite", "5,000.00", "", "95,000.00"]];
  it("skips preamble and finds the header", () => { expect(detectHeader(rows)).toBe(3); });
  it("maps common bank column names, preferring transaction date over value date", () => {
    expect(detectColumns(rows[3]!)).toEqual({ date: 0, description: 2, debit: 3, credit: 4, amount: -1, balance: 5 });
  });
  it("recognises single amount columns and synonyms", () => {
    const m = detectColumns(["Date", "Details", "Amount"]);
    expect(m).toMatchObject({ date: 0, description: 1, amount: 2, debit: -1, credit: -1 });
    expect(columnsUsable(m)).toBe(true);
    expect(columnsUsable(detectColumns(["Foo", "Bar"]))).toBe(false);
    expect(detectColumns(["Posting Date", "Memo", "Withdrawals", "Deposits"])).toMatchObject({ date: 0, description: 1, debit: 2, credit: 3 });
  });
  it("returns -1 when no header exists", () => { expect(detectHeader([["hello", "world"], ["a", "b"]])).toBe(-1); });
});

describe("amount parsing (no floating point)", () => {
  it.each([["1,250.50", 125050], ["₦5,000", 500000], ["(1,000.00)", -100000], ["-250", -25000], ["1500.00", 150000], ["12.5", 1250], ["2,000.00 DR", -200000], ["2,000.00 CR", 200000], ["NGN 300.10", 30010]])("%s -> %i", (s, v) => { expect(parseAmountMinor(s, "NGN")).toBe(v); });
  it.each(["", "-", "abc", "1.234", "1,2,3x"])("rejects %j", (s) => { expect(parseAmountMinor(s, "NGN")).toBeNull(); });
  it("respects zero-decimal currencies", () => { expect(parseAmountMinor("1500.00", "JPY")).toBe(1500); expect(parseAmountMinor("1500.5", "JPY")).toBeNull(); });
});

describe("dates", () => {
  it("parses ISO, day-first, month-first and month names", () => {
    expect(parseDate("2026-12-03", "dmy")).toBe("2026-12-03");
    expect(parseDate("03/12/2026", "dmy")).toBe("2026-12-03");
    expect(parseDate("03/12/2026", "mdy")).toBe("2026-03-12");
    expect(parseDate("3-Dec-2026", "dmy")).toBe("2026-12-03");
    expect(parseDate("03 December 2026", "dmy")).toBe("2026-12-03");
    expect(parseDate("03/12/26", "dmy")).toBe("2026-12-03");
    expect(parseDate("2026-12-03T10:00:00Z", "dmy")).toBe("2026-12-03");
  });
  it("rejects impossible dates", () => { expect(parseDate("31/02/2026", "dmy")).toBeNull(); expect(parseDate("hello", "dmy")).toBeNull(); expect(parseDate("13/13/2026", "dmy")).toBeNull(); });
  it("detects the order, and reports when it cannot tell", () => {
    expect(detectDateFormat(["13/01/2026", "02/02/2026"])).toEqual({ format: "dmy", ambiguous: false });
    expect(detectDateFormat(["01/13/2026"])).toEqual({ format: "mdy", ambiguous: false });
    expect(detectDateFormat(["2026-01-05"])).toEqual({ format: "ymd", ambiguous: false });
    expect(detectDateFormat(["01/02/2026", "03/04/2026"])).toEqual({ format: "dmy", ambiguous: true });
  });
});

describe("row extraction", () => {
  const header = ["Date", "Narration", "Debit", "Credit", "Balance"];
  const rows = [header, ["01/12/2026", "POS  Shoprite", "5,000.00", "", "95,000"], ["02/12/2026", "Salary", "", "350,000.00", ""], ["", "Total", "5,000", "350,000", ""], ["03/12/2026", "Bad", "x", "", ""], ["04/12/2026", "Zero", "0", "", ""]];
  it("uses debit/credit columns, collapses whitespace, and skips unreadable rows with a reason", () => {
    const { rows: out, skipped } = extractRows(rows, 0, detectColumns(header), "NGN", "dmy");
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ date: "2026-12-01", description: "POS Shoprite", amountMinor: 500000, direction: "out", balanceMinor: 9500000 });
    expect(out[1]).toMatchObject({ direction: "in", amountMinor: 35000000 });
    expect(skipped.map((s) => s.reason)).toEqual(["No readable date (likely a total, note or page break)", "Amount not understood", "Zero amount"]);
  });
  it("reads a single signed amount column", () => {
    const h = ["Date", "Description", "Amount"];
    const { rows: out } = extractRows([h, ["2026-12-01", "Lunch", "-2,500.00"], ["2026-12-02", "Refund", "1,000.00"]], 0, detectColumns(h), "NGN", "ymd");
    expect(out.map((r) => [r.direction, r.amountMinor])).toEqual([["out", 250000], ["in", 100000]]);
  });
});

describe("category suggestions", () => {
  it("suggests from the description and leaves unknowns blank", () => {
    expect(suggestCategory("NETFLIX.COM", "out")).toBe("subscriptions");
    expect(suggestCategory("UBER TRIP LAGOS", "out")).toBe("transport");
    expect(suggestCategory("MONTHLY SALARY DEC", "in")).toBe("salary");
    expect(suggestCategory("Transfer to John", "out")).toBeUndefined();
  });
});

const row = (index: number, date: string, description: string, major: number, direction: "in" | "out", category?: string): AnalysedRow => ({ index, date, description, amountMinor: major * 100, direction, balanceMinor: null, category });

describe("analysis", () => {
  const rows: AnalysedRow[] = [];
  let i = 1;
  for (const m of ["2026-09", "2026-10", "2026-11", "2026-12"]) {
    rows.push(row(i++, `${m}-01`, "Salary", 300000, "in", "salary"));
    rows.push(row(i++, `${m}-03`, `NETFLIX.COM ref ${1000 + i}`, 4400, "out", "subscriptions"));
    rows.push(row(i++, `${m}-05`, "Rent payment", 60000, "out", "rent"));
    for (let k = 0; k < 3; k++) rows.push(row(i++, `${m}-1${k}`, `Chicken Republic ${k}`, 2000 + k * 100, "out", "food"));
  }
  rows.push(row(i++, "2026-11-20", "Laptop purchase", 150000, "out", "shopping"));
  rows.push(row(i++, "2026-12-15", "Shoprite", 5000, "out", "food"));
  rows.push(row(i++, "2026-12-15", "Shoprite", 5000, "out", "food"));
  const a = analyse(rows, "NGN");

  it("totals months from integer amounts", () => {
    expect(a.coverage).toMatchObject({ months: 4, from: "2026-09-01", to: "2026-12-15" });
    expect(a.months[0]).toMatchObject({ month: "2026-09", incomeMinor: 30000000, expenseMinor: 6000000 + 440000 + 630000 });
    expect(a.totals.incomeMinor).toBe(120000000);
    expect(a.totals.netMinor).toBe(a.totals.incomeMinor - a.totals.expenseMinor);
    expect(a.totals.savingsRatePct).toBe(Math.round((a.totals.netMinor / a.totals.incomeMinor) * 100));
  });
  it("finds the recurring subscription despite changing reference numbers", () => {
    const n = a.recurring.find((r) => /netflix/i.test(r.label))!;
    expect(n).toMatchObject({ confidence: "likely", medianMinor: 440000, months: 4 });
    expect(a.recurring.some((r) => /rent/i.test(r.label))).toBe(true);
  });
  it("flags identical same-day lines as possible duplicates", () => {
    expect(a.duplicates).toEqual([{ label: "Shoprite", date: "2026-12-15", amountMinor: 500000, count: 2 }]);
  });
  it("flags the unusually large purchase, not the regular ones", () => {
    expect(a.unusual.map((u) => u.description)).toContain("Laptop purchase");
    expect(a.unusual.map((u) => u.description)).not.toContain("Salary");
  });
  it("flags the high-spend month and compares the last two months", () => {
    expect(a.highSpendMonths).toContain("2026-11");
    expect(a.comparison).toMatchObject({ latest: "2026-12", previous: "2026-11" });
  });
  it("opportunity figures are plain arithmetic and labelled as such", () => {
    const food = a.opportunities.find((o) => o.text.startsWith("Food"))!;
    expect(food.basis).toMatch(/Arithmetic/);
    expect(food.text).toContain("10%");
  });
  it("labels every summary line's basis, including assumptions", () => {
    expect(a.summary.every((s) => ["statement", "arithmetic", "assumption"].includes(s.basis))).toBe(true);
    expect(a.summary.some((s) => s.basis === "assumption")).toBe(true);
  });
  it("is honest about thin data", () => {
    const small = analyse([row(1, "2026-12-01", "Lunch", 100, "out"), row(2, "2026-12-02", "Pay", 1000, "in")], "NGN");
    expect(small.notes.join(" ")).toMatch(/Fewer than three months/);
    expect(small.unusual).toEqual([]);
    expect(analyse([], "NGN").coverage).toBeNull();
  });
  it("median is integer-safe", () => { expect(median([1, 2])).toBe(2); expect(median([5])).toBe(5); expect(median([])).toBe(0); });
});

describe("import records", () => {
  const acct: Account = { id: "acc", ownerId: "u", name: "GTBank", type: "bank", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: 0, updatedAt: 0 };
  const rows = [row(2, "2026-12-01", "Shoprite", 5000, "out", "food"), row(3, "2026-12-01", "Shoprite", 5000, "out", "food"), row(4, "2026-12-02", "Salary", 350000, "in", "salary"), row(5, "2026-12-03", "Odd", 10, "in", "rent")];
  it("ids are deterministic, unique per identical line, and depend on the account", async () => {
    const a = await assignIds("acc", rows), b = await assignIds("acc", rows), c = await assignIds("other", rows);
    expect([...a.values()]).toEqual([...b.values()]);
    expect(new Set(a.values()).size).toBe(4);
    expect(a.get(2)).not.toBe(c.get(2));
    expect(a.get(2)).toMatch(/^imp_[0-9a-f]{32}$/);
  });
  it("builds valid transactions, keeps only fitting categories and tags the import", async () => {
    const ids = await assignIds("acc", rows);
    const { records, errors } = buildRecords(rows, ids, acct, "u", "batch1", "Africa/Lagos", 123);
    expect(errors).toEqual([]);
    expect(records).toHaveLength(4);
    expect(records[0]).toMatchObject({ type: "expense", amountMinor: 500000, categoryId: "food", importId: "batch1", currency: "NGN", status: "posted" });
    expect(records[3]!.categoryId).toBeUndefined(); // an expense category on income is dropped, not saved
  });
  it("rejects rows for archived accounts through the normal validation", async () => {
    const ids = await assignIds("acc", rows);
    expect(buildRecords(rows, ids, { ...acct, archived: true }, "u", "b", "Africa/Lagos", 1).records).toHaveLength(0);
  });
  it("matches rows against existing records by day, direction and amount", () => {
    const existing: Transaction[] = [{ id: "x", ownerId: "u", type: "expense", amountMinor: 500000, currency: "NGN", accountId: "acc", occurredAt: Date.UTC(2026, 11, 1, 11), description: "", notes: "", status: "posted", createdAt: 0, updatedAt: 0 }];
    expect([...matchExisting(rows, existing, "acc", "Africa/Lagos")].sort()).toEqual([2, 3]);
    expect(matchExisting(rows, existing, "other", "Africa/Lagos").size).toBe(0);
  });
});
