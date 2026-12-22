import { ALL_CATEGORIES } from "@/config/categories";
import { formatMoney } from "@/features/finance/money";
import { normalizeDescription } from "./categorize";
import type { StatementRow } from "./parse";

export interface AnalysedRow extends StatementRow { category?: string }
export interface Analysis {
  coverage: { rows: number; months: number; from: string; to: string } | null;
  months: { month: string; incomeMinor: number; expenseMinor: number; netMinor: number }[];
  totals: { incomeMinor: number; expenseMinor: number; netMinor: number; savingsRatePct: number | null };
  categories: { id: string; label: string; totalMinor: number; sharePct: number }[];
  recurring: { key: string; label: string; medianMinor: number; occurrences: number; months: number; confidence: "likely" | "possible" }[];
  duplicates: { label: string; date: string; amountMinor: number; count: number }[];
  unusual: { index: number; date: string; description: string; amountMinor: number }[];
  highSpendMonths: string[];
  comparison: { latest: string; previous: string; deltaExpenseMinor: number; topChanges: { label: string; deltaMinor: number }[] } | null;
  opportunities: { text: string; basis: string }[];
  summary: { text: string; basis: "statement" | "arithmetic" | "assumption" }[];
  notes: string[];
}

export const median = (xs: number[]): number => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const label = (id?: string) => (id ? ALL_CATEGORIES.find((c) => c.id === id)?.label ?? "Uncategorised" : "Uncategorised");
const DISCRETIONARY = ["food", "shopping", "entertainment", "subscriptions", "transport"];

/**
 * Deterministic analysis of the rows the user has chosen to include. Every figure is either read straight
 * from the statement or simple arithmetic on it; the `basis` fields say which. Category labels are the
 * user's (possibly auto-suggested) choices. Nothing here predicts the future or claims a cause.
 */
export function analyse(rows: AnalysedRow[], currency: string): Analysis {
  const empty: Analysis = { coverage: null, months: [], totals: { incomeMinor: 0, expenseMinor: 0, netMinor: 0, savingsRatePct: null }, categories: [], recurring: [], duplicates: [], unusual: [], highSpendMonths: [], comparison: null, opportunities: [], summary: [], notes: [] };
  if (!rows.length) return empty;
  const money = (n: number) => formatMoney(n, currency);
  const byMonth = new Map<string, { i: number; e: number }>();
  for (const r of rows) { const m = r.date.slice(0, 7), v = byMonth.get(m) ?? { i: 0, e: 0 }; if (r.direction === "in") v.i += r.amountMinor; else v.e += r.amountMinor; byMonth.set(m, v); }
  const months = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, incomeMinor: v.i, expenseMinor: v.e, netMinor: v.i - v.e }));
  const income = sum(months.map((m) => m.incomeMinor)), expense = sum(months.map((m) => m.expenseMinor));
  const dates = rows.map((r) => r.date).sort();
  const nMonths = months.length;
  const out = rows.filter((r) => r.direction === "out");
  const notes: string[] = [];
  if (nMonths < 3) notes.push("Fewer than three months of data: recurring-payment and trend findings are limited.");

  const cat = new Map<string, number>();
  for (const r of out) cat.set(r.category ?? "", (cat.get(r.category ?? "") ?? 0) + r.amountMinor);
  const categories = [...cat.entries()].map(([id, totalMinor]) => ({ id, label: label(id || undefined), totalMinor, sharePct: expense ? Math.round((totalMinor / expense) * 100) : 0 })).sort((a, b) => b.totalMinor - a.totalMinor);

  // Recurring: look-alike descriptions with stable amounts across months.
  const groups = new Map<string, AnalysedRow[]>();
  for (const r of out) { const k = normalizeDescription(r.description); if (k.length >= 3) groups.set(k, [...(groups.get(k) ?? []), r]); }
  const recurring: Analysis["recurring"] = [];
  for (const [key, g] of groups) {
    const ms = new Set(g.map((r) => r.date.slice(0, 7))).size, med = median(g.map((r) => r.amountMinor));
    const stable = g.every((r) => Math.abs(r.amountMinor - med) <= med * 0.15);
    if (ms >= 3 && stable) recurring.push({ key, label: g[0]!.description, medianMinor: med, occurrences: g.length, months: ms, confidence: "likely" });
    else if (ms >= 2 && g.every((r) => Math.abs(r.amountMinor - med) <= med * 0.05)) recurring.push({ key, label: g[0]!.description, medianMinor: med, occurrences: g.length, months: ms, confidence: "possible" });
  }
  recurring.sort((a, b) => b.medianMinor - a.medianMinor);

  // Possible duplicates: same day, amount, direction and look-alike description more than once.
  const dupMap = new Map<string, AnalysedRow[]>();
  for (const r of rows) { const k = `${r.date}|${r.direction}|${r.amountMinor}|${normalizeDescription(r.description)}`; dupMap.set(k, [...(dupMap.get(k) ?? []), r]); }
  const duplicates = [...dupMap.values()].filter((g) => g.length > 1).map((g) => ({ label: g[0]!.description, date: g[0]!.date, amountMinor: g[0]!.amountMinor, count: g.length }));

  // Unusually large expenses: robust (median + MAD) so a few big items don't hide themselves.
  let unusual: Analysis["unusual"] = [];
  if (out.length >= 8) {
    const amts = out.map((r) => r.amountMinor), med = median(amts), mad = median(amts.map((a) => Math.abs(a - med)));
    const isOdd = (x: number) => (mad > 0 ? (0.6745 * (x - med)) / mad > 3.5 && x >= med * 2 : x >= med * 5);
    unusual = out.filter((r) => isOdd(r.amountMinor)).sort((a, b) => b.amountMinor - a.amountMinor).slice(0, 5).map((r) => ({ index: r.index, date: r.date, description: r.description, amountMinor: r.amountMinor }));
  } else notes.push("Too few expenses to judge which are unusual.");

  const highSpendMonths: string[] = [];
  if (nMonths >= 3) for (const m of months) { const others = months.filter((x) => x.month !== m.month).map((x) => x.expenseMinor); if (m.expenseMinor > (sum(others) / others.length) * 1.25) highSpendMonths.push(m.month); }

  let comparison: Analysis["comparison"] = null;
  if (nMonths >= 2) {
    const a = months[nMonths - 1]!, b = months[nMonths - 2]!;
    const catIn = (month: string) => { const o = new Map<string, number>(); for (const r of out.filter((x) => x.date.startsWith(month))) o.set(r.category ?? "", (o.get(r.category ?? "") ?? 0) + r.amountMinor); return o; };
    const ca = catIn(a.month), cb = catIn(b.month);
    const topChanges = [...new Set([...ca.keys(), ...cb.keys()])].map((k) => ({ label: label(k || undefined), deltaMinor: (ca.get(k) ?? 0) - (cb.get(k) ?? 0) })).filter((x) => x.deltaMinor !== 0).sort((x, y) => Math.abs(y.deltaMinor) - Math.abs(x.deltaMinor)).slice(0, 3);
    comparison = { latest: a.month, previous: b.month, deltaExpenseMinor: a.expenseMinor - b.expenseMinor, topChanges };
    notes.push("The most recent month in a statement may be incomplete, so month-to-month changes can look smaller or larger than they are.");
  }

  const opportunities: Analysis["opportunities"] = [];
  for (const c of categories.filter((x) => DISCRETIONARY.includes(x.id)).slice(0, 3)) {
    const avg = Math.round(c.totalMinor / nMonths);
    opportunities.push({ text: `${c.label} averaged ${money(avg)} a month (${c.sharePct}% of spending). Trimming it by 10% would free about ${money(Math.round(avg / 10))} a month.`, basis: "Arithmetic on your statement, not a prediction or a recommendation to cut." });
  }
  const likely = recurring.filter((r) => r.confidence === "likely");
  if (likely.length) opportunities.push({ text: `Likely recurring payments add up to about ${money(sum(likely.map((r) => r.medianMinor)))} a month. Check whether you still use each one.`, basis: "Matched by similar description and amount across months; confirm each yourself." });
  if (highSpendMonths.length) opportunities.push({ text: `Spending was well above your average in ${highSpendMonths.join(", ")}. Look at what happened in those months.`, basis: "More than 25% above the average of the other months." });

  const rate = income > 0 ? Math.round(((income - expense) / income) * 100) : null;
  const summary: Analysis["summary"] = [
    { text: `${rows.length} transactions across ${nMonths} month${nMonths === 1 ? "" : "s"} (${dates[0]} to ${dates[dates.length - 1]}).`, basis: "statement" },
    { text: `Money in ${money(income)}, money out ${money(expense)}, net ${money(income - expense)}.`, basis: "statement" },
    { text: `Average per month: ${money(Math.round(income / nMonths))} in, ${money(Math.round(expense / nMonths))} out.`, basis: "arithmetic" },
  ];
  if (rate !== null) summary.push({ text: rate >= 0 ? `Across this period you kept ${rate}% of what came in (money in minus money out).` : `Across this period money out was ${Math.abs(rate)}% more than money in.`, basis: "arithmetic" });
  if (categories[0]) summary.push({ text: `Largest spending category: ${categories[0].label} at ${categories[0].sharePct}% of money out. Categories are suggestions you reviewed, so treat this as approximate.`, basis: "assumption" });
  summary.push({ text: "This statement may leave out cash spending, other accounts and transfers to savings, so it is a partial picture of your finances.", basis: "assumption" });

  return { coverage: { rows: rows.length, months: nMonths, from: dates[0]!, to: dates[dates.length - 1]! }, months, totals: { incomeMinor: income, expenseMinor: expense, netMinor: income - expense, savingsRatePct: rate }, categories, recurring, duplicates, unusual, highSpendMonths, comparison, opportunities, summary, notes };
}
