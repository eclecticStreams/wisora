import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyse } from "@/features/statements/analyze";
import { suggestCategory } from "@/features/statements/categorize";
import { parseCsv } from "@/features/statements/csv";
import { detectColumns, detectDateFormat, detectHeader, extractRows } from "@/features/statements/parse";

/** End to end on a realistic bank-style export: preamble, quoted thousands, footer line, DD/MM/YYYY dates. */
describe("statement pipeline on samples/sample-statement.csv", () => {
  const grid = parseCsv(readFileSync("samples/sample-statement.csv", "utf8"));
  const h = detectHeader(grid);
  const map = detectColumns(grid[h]!);
  const fmt = detectDateFormat(grid.slice(h + 1).map((r) => r[map.date] ?? ""));
  const { rows, skipped } = extractRows(grid, h, map, "NGN", fmt.format);

  it("finds the header below the preamble and maps the columns", () => {
    expect(h).toBe(5);
    expect(map).toMatchObject({ date: 0, description: 2, debit: 3, credit: 4, balance: 5 });
    expect(fmt).toEqual({ format: "dmy", ambiguous: false });
  });
  it("reads 17 transactions and skips only the closing-balance line", () => {
    expect(rows).toHaveLength(17);
    expect(skipped).toHaveLength(1);
    expect(rows[0]).toMatchObject({ date: "2026-09-01", direction: "in", amountMinor: 30000000, balanceMinor: 38000000 });
  });
  it("running balances in the file reconcile with the extracted amounts", () => {
    let prev = rows[0]!.balanceMinor! - rows[0]!.amountMinor; // balance before the first row
    for (const r of rows) { prev += r.direction === "in" ? r.amountMinor : -r.amountMinor; expect(r.balanceMinor).toBe(prev); }
  });
  it("analyses the statement with sensible findings", () => {
    const a = analyse(rows.map((r) => ({ ...r, category: suggestCategory(r.description, r.direction) })), "NGN");
    expect(a.coverage).toMatchObject({ months: 4, from: "2026-09-01", to: "2026-12-12" });
    expect(a.totals.incomeMinor).toBe(120000000);
    expect(a.recurring.map((r) => r.label)).toEqual(expect.arrayContaining([expect.stringMatching(/RENT/), expect.stringMatching(/NETFLIX/)]));
    expect(a.categories.find((c) => c.id === "rent")?.totalMinor).toBe(24000000);
    expect(a.unusual.map((u) => u.description)).toContain("JUMIA ORDER LAPTOP");
    expect(a.highSpendMonths).toContain("2026-11");
  });
});
