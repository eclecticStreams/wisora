import { describe, expect, it } from "vitest";
import { addMinor, formatDecimal, formatMoney, MoneyError, parseToMinor } from "@/features/finance/money";

describe("money parsing and formatting", () => {
  it("parses decimals without floating point error", () => {
    expect(parseToMinor("0.10", "NGN") + parseToMinor("0.20", "NGN")).toBe(30);
    expect(parseToMinor("1,250.50", "NGN")).toBe(125050);
    expect(parseToMinor("₦1500", "NGN")).toBe(150000);
    expect(parseToMinor("19.99", "USD")).toBe(1999);
    expect(parseToMinor("5", "NGN")).toBe(500);
    expect(parseToMinor("5.5", "NGN")).toBe(550);
  });
  it("respects zero-decimal currencies", () => {
    expect(parseToMinor("1500", "JPY")).toBe(1500);
    expect(() => parseToMinor("1500.5", "JPY")).toThrow(MoneyError);
  });
  it("rejects extra precision, junk and unknown currencies", () => {
    expect(() => parseToMinor("1.234", "NGN")).toThrow(MoneyError);
    expect(() => parseToMinor("abc", "NGN")).toThrow(MoneyError);
    expect(() => parseToMinor("", "NGN")).toThrow(MoneyError);
    expect(() => parseToMinor("1", "XXX")).toThrow(MoneyError);
  });
  it("rejects unsafe integers", () => {
    expect(() => parseToMinor("99999999999999999999", "NGN")).toThrow(MoneyError);
    expect(() => addMinor(Number.MAX_SAFE_INTEGER, 1)).toThrow(MoneyError);
    expect(() => addMinor(1.5, 1)).toThrow(MoneyError);
  });
  it("formats with grouping and sign", () => {
    expect(formatDecimal(125050, "NGN")).toBe("1,250.50");
    expect(formatDecimal(5, "NGN")).toBe("0.05");
    expect(formatDecimal(-100000, "NGN")).toBe("-1,000.00");
    expect(formatDecimal(1500, "JPY")).toBe("1,500");
    expect(formatMoney(-125050, "NGN")).toBe("-₦1,250.50");
    expect(formatMoney(100, "XOF")).toBe("XOF 100");
  });
  it("round-trips parse and format", () => {
    for (const s of ["0.01", "999.99", "1,000,000.00", "12.30"]) {
      const minor = parseToMinor(s, "NGN");
      expect(parseToMinor(formatDecimal(minor, "NGN"), "NGN")).toBe(minor);
    }
  });
});
