/**
 * Money primitives. All authoritative amounts are integers in minor units
 * (kobo for NGN, cents for USD). Floating point is never used for storage or
 * arithmetic; parsing and formatting work on decimal strings.
 */

export type CurrencyCode = string;

/** Minor-unit exponent per currency. Unknown currencies are rejected, not guessed. */
const PRECISION: Record<string, number> = {
  NGN: 2, USD: 2, GBP: 2, EUR: 2, GHS: 2, KES: 2, ZAR: 2, CAD: 2,
  XOF: 0, UGX: 0, JPY: 0,
};

export const SUPPORTED_CURRENCIES = Object.keys(PRECISION);

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

export function currencyPrecision(currency: CurrencyCode): number {
  const p = PRECISION[currency];
  if (p === undefined) throw new MoneyError(`Unsupported currency: ${currency}`);
  return p;
}

export function assertSafeMinor(value: number, label = "amount"): number {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be a safe integer in minor units`);
  }
  return value;
}

export function addMinor(a: number, b: number): number {
  return assertSafeMinor(assertSafeMinor(a) + assertSafeMinor(b), "sum");
}

export function subMinor(a: number, b: number): number {
  return assertSafeMinor(assertSafeMinor(a) - assertSafeMinor(b), "difference");
}

/**
 * Parse a user-typed decimal string ("1,250.50") into minor units without
 * floating point. Rejects extra precision rather than silently rounding.
 */
export function parseToMinor(input: string, currency: CurrencyCode): number {
  const precision = currencyPrecision(currency);
  const cleaned = input.trim().replace(/[,\s_]/g, "").replace(/^[₦$£€]/, "");
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) throw new MoneyError("Enter a valid amount, for example 1500 or 1,500.50");
  const [, sign, whole = "0", frac = ""] = match;
  if (frac.length > precision) {
    throw new MoneyError(`${currency} supports at most ${precision} decimal places`);
  }
  const minorText = whole + frac.padEnd(precision, "0");
  const value = Number(minorText);
  assertSafeMinor(value);
  return sign ? -value : value;
}

/** Format minor units as a plain decimal string using integer math only. */
export function formatDecimal(minor: number, currency: CurrencyCode): string {
  const precision = currencyPrecision(currency);
  assertSafeMinor(minor);
  const negative = minor < 0;
  const digits = String(Math.abs(minor)).padStart(precision + 1, "0");
  const whole = digits.slice(0, digits.length - precision);
  const frac = precision ? digits.slice(-precision) : "";
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}${precision ? "." + frac : ""}`;
}

const SYMBOLS: Record<string, string> = {
  NGN: "₦", USD: "$", GBP: "£", EUR: "€", GHS: "GH₵", KES: "KSh ", ZAR: "R", CAD: "CA$", JPY: "¥",
};

/** Display string such as "₦1,250.50". Falls back to the ISO code when no symbol is known. */
export function formatMoney(minor: number, currency: CurrencyCode): string {
  const body = formatDecimal(minor, currency);
  const symbol = SYMBOLS[currency];
  if (!symbol) return `${currency} ${body}`;
  return body.startsWith("-") ? `-${symbol}${body.slice(1)}` : `${symbol}${body}`;
}
