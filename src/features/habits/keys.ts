/** Calendar-day keys ("YYYY-MM-DD") in the user's timezone. Day maths is timezone-free once keys exist. */
import { toDateInput } from "@/features/finance/dates";

export type DateKey = string;
const ms = (k: DateKey) => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y!, m! - 1, d!); };
const fmt = (t: number) => new Date(t).toISOString().slice(0, 10);

export const isDateKey = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && fmt(ms(v)) === v;
export const addDays = (k: DateKey, n: number): DateKey => fmt(ms(k) + n * 86_400_000);
export const weekdayOf = (k: DateKey): number => new Date(ms(k)).getUTCDay(); // 0 = Sunday
export const weekStart = (k: DateKey): DateKey => addDays(k, -((weekdayOf(k) + 6) % 7)); // Monday
export const daysBetween = (a: DateKey, b: DateKey): number => Math.round((ms(b) - ms(a)) / 86_400_000);
export const todayKey = (now: number, tz: string): DateKey => toDateInput(now, tz);
export const monthStartKey = (k: DateKey): DateKey => k.slice(0, 7) + "-01";
export const addMonths = (k: DateKey, n: number): DateKey => { const d = new Date(ms(monthStartKey(k))); d.setUTCMonth(d.getUTCMonth() + n); return fmt(d.getTime()); };
export const daysInMonth = (k: DateKey): number => daysBetween(monthStartKey(k), addMonths(k, 1));
