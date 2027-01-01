import { currencyPrecision } from "../finance/money";
import type { Activity } from "./types";

/** [label, value] lines for one period ("2026-12" or "2026"). Only recorded data is counted. */
/** A period is a date prefix (day, month, year) or an explicit list of days (a week). */
export type Period = string | string[];
export const inPeriod = (date: string, p: Period) => (typeof p === "string" ? date.startsWith(p) : p.includes(date));

export function buildReport(all: Activity[], period: Period): [string, number][] {
  const rows = all.filter((a) => inPeriod(a.date, period));
  const of = (c: string) => rows.filter((a) => a.category === c);
  const num = (a: Activity, k: string) => Number(a.details?.[k] ?? 0) || 0;
  const is = (a: Activity, k: string, v: string) => a.details?.[k] === v;
  const done = (l: Activity[]) => l.filter((a) => a.status === "completed");
  const sum = (l: Activity[], k: string) => l.reduce((s, a) => s + num(a, k), 0);
  const football = done(of("Football")), events = of("Event or seminar"), apps = of("Application");
  const attended = done(events).length, missed = events.filter((a) => a.status === "missed").length;
  const sent = apps.filter((a) => ["Submitted", "Shortlisted", "Interview", "Accepted", "Rejected", "Withdrawn"].includes(String(a.details?.stage)));
  const accepted = apps.filter((a) => is(a, "stage", "Accepted")).length, rejected = apps.filter((a) => is(a, "stage", "Rejected")).length;
  const out: [string, number][] = [
    ["Activities recorded", rows.length], ["Activities completed", done(rows).length], ["Activities missed", rows.filter((a) => a.status === "missed").length],
    ["Creative works completed", done(of("Creative work")).length],
    ["Events recorded", events.length], ["Events attended", attended], ["Events missed", missed], ["Events cancelled", events.filter((a) => a.status === "cancelled").length],
    ["Applications submitted", sent.length], ["Applications accepted", accepted], ["Applications rejected", rejected],
    ["Football matches played", football.length], ["Goals scored", sum(football, "goals")], ["Assists", sum(football, "assists")],
    ["Wins", football.filter((a) => is(a, "result", "Win")).length], ["Draws", football.filter((a) => is(a, "result", "Draw")).length], ["Losses", football.filter((a) => is(a, "result", "Loss")).length],
    ["Achievements", done(of("Achievement")).length],
  ];
  if (attended + missed) out.push(["Event attendance rate %", Math.round((attended / (attended + missed)) * 100)]);
  if (accepted + rejected) out.push(["Application success rate %", Math.round((accepted / (accepted + rejected)) * 100)]);
  if (football.length) out.push(["Win rate %", Math.round((football.filter((a) => is(a, "result", "Win")).length / football.length) * 100)]);
  const bump = (k: string, v = 1) => { const i = out.findIndex((x) => x[0] === k); if (i < 0) out.push([k, v]); else out[i] = [k, out[i]![1] + v]; };
  for (const a of done(rows)) {
    if (a.organisation) bump(`${a.organisation}: completed`);
    if (a.subcategory) bump(`${a.category} / ${a.subcategory}`);
    if (a.durationMin) bump(`Minutes: ${a.category}`, a.durationMin);
    if (a.costMinor) bump(`Cost noted on activities: ${a.category} (${a.currency})`, a.costMinor / 10 ** currencyPrecision(a.currency));
  }
  // Latest follower snapshot per account within the period.
  const latest = new Map<string, number>();
  for (const a of [...of("Social media")].sort((x, y) => x.date.localeCompare(y.date))) if (a.details?.account && a.details.followers !== undefined) latest.set(String(a.details.account), num(a, "followers"));
  for (const [account, followers] of latest) out.push([`Followers: ${account}`, followers]);
  return out;
}

/** Quotes every cell and neutralises spreadsheet formulas. */
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => { const s = String(c); return `"${(typeof c === "string" && /^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; }).join(",")).join("\r\n");
