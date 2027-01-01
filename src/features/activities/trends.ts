import type { Activity } from "./types";

const has = (a: Activity, k: string) => a.details?.[k] !== undefined && a.details[k] !== "";
const growth = (now: number, before?: number) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);

/** Latest follower snapshot per account per month. Months without a snapshot are left out, never treated as zero. */
export function followerTrends(all: Activity[]) {
  const accounts = new Map<string, { name: string; months: Map<string, number> }>();
  for (const a of all.filter((x) => x.category === "Social media" && x.status === "completed" && has(x, "account") && has(x, "followers")).sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt)) {
    const name = String(a.details!.account).trim(), key = name.toLowerCase();
    const entry = accounts.get(key) ?? { name, months: new Map<string, number>() };
    entry.months.set(a.date.slice(0, 7), Number(a.details!.followers));
    accounts.set(key, entry);
  }
  return [...accounts.values()].map(({ name, months }) => {
    const points = [...months].map(([month, value]) => ({ month, value }));
    const last = points.at(-1)!, previous = points.at(-2);
    const lastYear = points.filter((p) => p.month.slice(0, 4) < last.month.slice(0, 4)).at(-1);
    return { name, points, last, previous, lastYear, monthly: growth(last.value, previous?.value), yearly: growth(last.value, lastYear?.value) };
  });
}

/** One row per semester, using the most recently dated GPA and CGPA recorded for it. */
export function semesters(all: Activity[]) {
  const out = new Map<string, { semester: string; date: string; gpa?: number; cgpa?: number }>();
  for (const a of all.filter((x) => x.category === "Academic" && has(x, "semester") && (has(x, "gpa") || has(x, "cgpa"))).sort((x, y) => x.date.localeCompare(y.date))) {
    const semester = String(a.details!.semester).trim();
    const row: { semester: string; date: string; gpa?: number; cgpa?: number } = out.get(semester.toLowerCase()) ?? { semester, date: a.date };
    if (has(a, "gpa")) row.gpa = Number(a.details!.gpa);
    if (has(a, "cgpa")) row.cgpa = Number(a.details!.cgpa);
    out.set(semester.toLowerCase(), row);
  }
  return [...out.values()];
}

/** Revenue recorded on completed work, per client and currency. Currencies are never added together. */
export function clientRevenue(all: Activity[], year: string) {
  const out = new Map<string, { client: string; currency: string; total: number }>();
  for (const a of all.filter((x) => x.status === "completed" && x.date.startsWith(year) && has(x, "revenue"))) {
    const client = String(a.details!.client ?? "").trim() || a.organisation || "No client named";
    const key = `${client.toLowerCase()}|${a.currency}`;
    const row = out.get(key) ?? { client, currency: a.currency, total: 0 };
    row.total += Number(a.details!.revenue) || 0;
    out.set(key, row);
  }
  return [...out.values()].sort((a, b) => a.currency.localeCompare(b.currency) || b.total - a.total);
}
