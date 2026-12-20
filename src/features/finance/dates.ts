/** Timezone-aware date helpers. All instants are epoch milliseconds; periods are [from, to). */
function offsetMs(ms: number, tz: string): number {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!) - Math.floor(ms / 1000) * 1000;
}

/** Epoch ms for a wall-clock time in the given timezone. */
export function zonedToEpoch(y: number, m: number, d: number, tz: string, h = 0, mi = 0): number {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = guess - offsetMs(guess, tz);
  return guess - offsetMs(first, tz);
}

export function zonedParts(ms: number, tz: string) {
  const shifted = new Date(ms + offsetMs(ms, tz));
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth() + 1, d: shifted.getUTCDate(), weekday: shifted.getUTCDay() };
}

export function monthBounds(ms: number, tz: string): [number, number] {
  const { y, m } = zonedParts(ms, tz);
  return [zonedToEpoch(y, m, 1, tz), m === 12 ? zonedToEpoch(y + 1, 1, 1, tz) : zonedToEpoch(y, m + 1, 1, tz)];
}

export type PeriodPreset = "week" | "month" | "lastMonth" | "year" | "custom";

export function periodRange(preset: PeriodPreset, now: number, tz: string, custom?: { from: number; to: number }): [number, number] {
  const { y, m, d, weekday } = zonedParts(now, tz);
  switch (preset) {
    case "week": {
      const back = (weekday + 6) % 7; // Monday start
      const start = zonedToEpoch(y, m, d - back, tz);
      return [start, zonedToEpoch(y, m, d - back + 7, tz)];
    }
    case "month": return monthBounds(now, tz);
    case "lastMonth": return m === 1 ? [zonedToEpoch(y - 1, 12, 1, tz), zonedToEpoch(y, 1, 1, tz)] : [zonedToEpoch(y, m - 1, 1, tz), zonedToEpoch(y, m, 1, tz)];
    case "year": return [zonedToEpoch(y, 1, 1, tz), zonedToEpoch(y + 1, 1, 1, tz)];
    case "custom": return custom ? [custom.from, custom.to] : monthBounds(now, tz);
  }
}

/** "2026-12-15" from an instant, in the timezone. */
export function toDateInput(ms: number, tz: string): string {
  const { y, m, d } = zonedParts(ms, tz);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/** Instant for a "YYYY-MM-DD" value; noon local time so the day is stable. Null if invalid. */
export function fromDateInput(v: string, tz: string, endOfDayExclusive = false): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return endOfDayExclusive ? zonedToEpoch(y, mo, d + 1, tz) : zonedToEpoch(y, mo, d, tz, 12);
}

/** Start of the given "YYYY-MM-DD" day in the timezone. Null if invalid. */
export function dateInputToStart(v: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m || +m[2]! < 1 || +m[2]! > 12 || +m[3]! < 1 || +m[3]! > 31) return null;
  return zonedToEpoch(+m[1]!, +m[2]!, +m[3]!, tz);
}
