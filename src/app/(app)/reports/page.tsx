"use client";
import { useState } from "react";
import { Button, Card, Input, Select, Spinner } from "@/components/ui";
import { Bars } from "@/features/activities/Bars";
import { insights } from "@/features/activities/insights";
import { toXlsx } from "@/features/activities/xlsx";
import { isComplete } from "@/features/habits/streaks";
import { categoryLabel } from "@/config/categories";
import { buildReport, inPeriod, toCsv, type Period } from "@/features/activities/report";
import { useFinance } from "@/features/finance/FinanceProvider";
import { toDateInput } from "@/features/finance/dates";
import { formatMoney } from "@/features/finance/money";
import { addMonths } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";

export default function ReportsPage() {
  const { activities, habits, logs, goals, today, timezone, loading, error } = useLife();
  const fin = useFinance();
  const [kind, setKind] = useState("month");
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  if (loading || fin.loading) return <Spinner />;
  const m = month || today.slice(0, 7);
  const base = day || today;
  const shift = (k: string, n: number) => new Date(Date.parse(`${k}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const monday = shift(base, -((new Date(`${base}T00:00:00Z`).getUTCDay() + 6) % 7));
  const week = (start: string) => Array.from({ length: 7 }, (_, i) => shift(start, i));
  const period: Period = kind === "year" ? m.slice(0, 4) : kind === "month" ? m : kind === "day" ? base : week(monday);
  const previous: Period = kind === "year" ? String(Number(m.slice(0, 4)) - 1) : kind === "month" ? addMonths(`${m}-01`, -1).slice(0, 7) : kind === "day" ? shift(base, -1) : week(shift(monday, -7));
  const name = typeof period === "string" ? period : `week of ${monday}`;
  const prevName = typeof previous === "string" ? previous : `week of ${previous[0]}`;

  const money = (p: Period) => {
    const out = new Map<string, number>();
    for (const x of fin.transactions) {
      if (x.status !== "posted" || (x.type === "transfer" && !x.savingsGoalId) || !inPeriod(toDateInput(x.occurredAt, timezone), p)) continue;
      const add = (label: string) => { const key = `${label} (${x.currency})`; out.set(key, (out.get(key) ?? 0) + x.amountMinor); };
      add(x.type === "income" ? "Income" : x.type === "transfer" ? "Savings contributions" : "Expenses");
      if (x.type === "expense") add(`Spent on ${categoryLabel(x.categoryId)}`);
      if (x.type !== "transfer" && x.scope) add(`${x.scope === "business" ? "Business" : "Personal"} ${x.type}`);
      if (x.type === "expense" && x.paymentMethod) add(`Paid by ${x.paymentMethod}`);
    }
    return out;
  };
  const now = money(period), before = money(previous);
  const prevStats = new Map(buildReport(activities, previous));
  const hadRecords = activities.some((a) => inPeriod(a.date, previous));
  const extra = (p: Period) => new Map<string, number>([
    ["Habit check-ins completed", logs.filter((l) => inPeriod(l.date, p) && habits.some((h) => h.id === l.habitId && isComplete(h, l))).length],
    ...goals.filter((g) => g.status !== "archived").map((g): [string, number] => [`Activities for goal: ${g.name}`, activities.filter((a) => a.goalId === g.id && a.status === "completed" && inPeriod(a.date, p)).length]),
  ]);
  const extraBefore = extra(previous);
  const notes = insights(new Map(buildReport(activities, period)), prevStats);
  const lines: string[][] = [
    ...[...extra(period)].map(([k, v]) => [k, String(v), String(extraBefore.get(k) ?? 0)]),
    ...[...new Set([...now.keys(), ...before.keys()])].sort().map((k) => { const c = k.slice(-4, -1); return [k, formatMoney(now.get(k) ?? 0, c), before.has(k) ? formatMoney(before.get(k)!, c) : "No record"]; }),
    ...buildReport(activities, period).map(([k, v]) => [k, String(v), hadRecords && prevStats.has(k) ? String(prevStats.get(k)) : "No record"]),
  ];
  const download = () => {
    const url = URL.createObjectURL(new Blob(["\uFEFF" + toCsv([["Measure", name, prevName], ...lines])], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `wisora-report-${name}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const downloadXlsx = () => {
    const url = URL.createObjectURL(new Blob([toXlsx([["Measure", name, prevName], ...lines])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a"); a.href = url; a.download = `wisora-report-${name}.xlsx`; a.click(); URL.revokeObjectURL(url);
  };
  const chart = ["Activities completed", "Creative works completed", "Events attended", "Events missed", "Applications submitted", "Football matches played"];
  const current = new Map(buildReport(activities, period));
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Reports</h1><div className="flex flex-wrap justify-end gap-2 print:hidden"><Button variant="secondary" onClick={download}>CSV</Button><Button variant="secondary" onClick={downloadXlsx}>Excel</Button><Button onClick={() => window.print()}>PDF</Button></div></div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Select aria-label="Report type" value={kind} onChange={(e) => setKind(e.target.value)}><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Annual</option></Select>
        {kind === "day" || kind === "week"
          ? <Input type="date" aria-label="Date" value={day} onChange={(e) => setDay(e.target.value)} />
          : <Input type="month" aria-label="Period" value={month} onChange={(e) => setMonth(e.target.value)} />}
      </div>
      <Card className="p-4"><Bars title={`Recorded: ${name}`} data={chart.map((k) => ({ label: k, value: current.get(k) ?? 0 }))} /></Card>
      {notes.length > 0 && <Card className="space-y-3 p-4"><h2 className="font-bold">Insights</h2>{notes.map((n) => <div key={n.fact} className="text-sm"><p><span className="font-semibold">Recorded: </span>{n.fact}</p><p className="text-muted">Suggestion: {n.suggestion}</p></div>)}</Card>}
      <Card className="overflow-x-auto p-4"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted"><th className="py-2">Measure</th><th>{name}</th><th>{prevName}</th></tr></thead>
        <tbody>{lines.map(([k, v, p]) => <tr key={k} className="border-t border-border"><td className="py-2">{k}</td><td className="font-semibold">{v}</td><td className="text-muted">{p}</td></tr>)}</tbody>
      </table></Card>
    </div>
  );
}
