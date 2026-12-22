"use client";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import { useMemo } from "react";
import { Card, EmptyState } from "@/components/ui";
import { useFinance } from "@/features/finance/FinanceProvider";
import { zonedParts, zonedToEpoch } from "@/features/finance/dates";
import { summarisePeriod } from "@/features/finance/ledger";
import { formatMoney } from "@/features/finance/money";
import { lifeGoalProgress } from "@/features/goals/progress";
import { OBSTACLES } from "@/features/friction/types";
import { addDays, weekdayOf } from "@/features/habits/keys";
import { computeHabitStats, occurrences } from "@/features/habits/streaks";
import { useLife } from "@/features/life/LifeProvider";

const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AnalyticsPage() {
  const life = useLife(), fin = useFinance();
  const active = life.habits.filter((h) => h.status === "active");

  const rows = useMemo(() => active.map((h) => ({ h, s: computeHabitStats(h, life.logs, life.today) })), [active, life.logs, life.today]);
  const rated = rows.filter((r) => r.s.rate !== null);
  const best = [...rated].sort((a, b) => b.s.rate! - a.s.rate!).slice(0, 3);
  const attention = rated.filter((r) => r.s.rate! < 60).sort((a, b) => a.s.rate! - b.s.rate!).slice(0, 3);

  // Day-of-week pattern across daily/weekday habits over 60 days, shown only with enough data.
  const dow = useMemo(() => {
    const from = addDays(life.today, -59), tot = Array(7).fill(0) as number[], done = Array(7).fill(0) as number[];
    for (const h of active) for (const o of occurrences(h, life.logs, life.today)) {
      if (o.kind !== "day" || o.pending || o.key < from) continue;
      const d = weekdayOf(o.key); tot[d]!++; if (o.done) done[d]!++;
    }
    const all = tot.reduce((a, b) => a + b, 0), allDone = done.reduce((a, b) => a + b, 0);
    if (all < 28) return null;
    const overall = Math.round((allDone / all) * 100);
    const days = tot.map((t, d) => ({ d, t, rate: t >= 4 ? Math.round((done[d]! / t) * 100) : null })).filter((x) => x.rate !== null);
    const worst = [...days].sort((a, b) => a.rate! - b.rate!)[0];
    return worst && overall - worst.rate! >= 20 ? { name: WD[worst.d]!, rate: worst.rate!, overall } : { name: null, rate: 0, overall };
  }, [active, life.logs, life.today]);

  const goalStats = useMemo(() => {
    const live = life.goals.filter((g) => g.status !== "archived");
    return { completed: live.filter((g) => g.status === "completed").length,
      delayed: live.filter((g) => lifeGoalProgress(g, life.today).overdue && g.status === "active").length,
      active: live.filter((g) => g.status === "active").length };
  }, [life.goals, life.today]);

  const months = useMemo(() => {
    const { y, m } = zonedParts(nowMs(), life.timezone);
    return [0, 1, 2].map((i) => { const mm = m - i, yy = mm < 1 ? y - 1 : y, mo = mm < 1 ? mm + 12 : mm;
      return { label: `${MONTH[mo - 1]} ${yy}`, from: zonedToEpoch(yy, mo, 1, life.timezone), to: mo === 12 ? zonedToEpoch(yy + 1, 1, 1, life.timezone) : zonedToEpoch(yy, mo + 1, 1, life.timezone) }; });
  }, [life.timezone]);
  const currencies = [...new Set(fin.accounts.map((a) => a.currency))];

  const obstacleCounts = useMemo(() => { const from = addDays(life.today, -60), m = new Map<string, number>(); for (const o of life.obstacles) if (o.weekStart >= from) m.set(o.reason, (m.get(o.reason) ?? 0) + 1); return [...m.entries()].map(([id, n]) => ({ label: OBSTACLES.find(([v]) => v === id)?.[1] ?? id, n })).sort((a, b) => b.n - a.n); }, [life.obstacles, life.today]);

  const nothing = active.length === 0 && life.goals.length === 0 && fin.transactions.length === 0;
  return (
    <div className="space-y-5">
      <div><h1 className="text-3xl font-bold tracking-tight">Analytics</h1><p className="mt-1 text-sm text-muted">Only what your own records support. Nothing here is a prediction or a judgement.</p></div>
      {nothing && <Card><EmptyState title="Nothing to analyse yet" body="Once you record transactions, habits and goals, summaries will appear here." /></Card>}

      {active.length > 0 && <Card><h2 className="font-semibold">Habits, last 30 days</h2>
        {rated.length === 0 ? <p className="mt-2 text-sm text-muted">Your habits haven't had a scheduled day complete yet.</p> : <ul className="mt-3 space-y-3">{rated.map(({ h, s }) => (
          <li key={h.id}><div className="flex justify-between text-sm"><span>{h.name}</span><span className="tabular-nums">{s.rate}% · {s.completed} of {s.scheduled}</span></div><div className="mt-1 h-2 rounded-full bg-surface-2" aria-hidden><div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, s.rate!)}%` }} /></div></li>))}</ul>}
        {best.length > 0 && <p className="mt-4 text-sm"><strong>Most consistent:</strong> {best.map((b) => b.h.name).join(", ")}</p>}
        {attention.length > 0 && <p className="mt-1 text-sm"><strong>Could use a lighter schedule:</strong> {attention.map((b) => b.h.name).join(", ")} <Link className="text-primary underline" href="/habits">Adjust in Habits</Link></p>}
        {dow && (dow.name ? <p className="mt-3 text-sm text-muted">Over the last 60 days you completed {dow.rate}% of scheduled habits on {dow.name}s, against {dow.overall}% overall. That is a pattern in your records, not a cause.</p> : <p className="mt-3 text-sm text-muted">Your completion is fairly even across days of the week ({dow.overall}% overall).</p>)}
      </Card>}

      {obstacleCounts.length > 0 && <Card><h2 className="font-semibold">What gets in the way</h2><p className="mt-1 text-sm text-muted">Reasons you gave in the last 60 days, counted per habit per week.</p><ul className="mt-2 space-y-1 text-sm">{obstacleCounts.map((o) => <li key={o.label}>{o.label}: {o.n}</li>)}</ul></Card>}

      {life.goals.length > 0 && <Card><h2 className="font-semibold">Goals</h2><dl className="mt-3 grid grid-cols-3 gap-3 text-sm"><div><dt className="text-xs text-muted">Active</dt><dd className="text-lg font-bold">{goalStats.active}</dd></div><div><dt className="text-xs text-muted">Completed</dt><dd className="text-lg font-bold">{goalStats.completed}</dd></div><div><dt className="text-xs text-muted">Past deadline</dt><dd className="text-lg font-bold">{goalStats.delayed}</dd></div></dl></Card>}

      {currencies.length > 0 && fin.transactions.length > 0 && <Card><h2 className="font-semibold">Money, last three months</h2>
        {currencies.map((cur) => (<div key={cur} className="mt-3 overflow-x-auto"><table className="w-full min-w-80 text-left text-sm"><caption className="mb-1 text-left text-xs font-semibold text-muted">{cur}</caption>
          <thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Month</th><th className="font-medium">Income</th><th className="font-medium">Expenses</th><th className="font-medium">Net</th></tr></thead>
          <tbody>{months.map((mo) => { const s = summarisePeriod(fin.transactions, cur, mo.from, mo.to); return <tr key={mo.label} className="border-t border-border"><td className="py-2">{mo.label}</td><td className="tabular-nums">{formatMoney(s.incomeMinor, cur)}</td><td className="tabular-nums">{formatMoney(s.expenseMinor, cur)}</td><td className="tabular-nums">{formatMoney(s.netMinor, cur)}</td></tr>; })}</tbody></table></div>))}
        <p className="mt-3 text-xs text-muted">Transfers between your own accounts are excluded.</p></Card>}
    </div>
  );
}
